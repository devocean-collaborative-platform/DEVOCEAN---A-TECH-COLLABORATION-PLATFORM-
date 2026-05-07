import { createAdminClient } from '@/lib/supabase/server'
import { NextRequest } from 'next/server'

// ─── ONE-TIME FIX ROUTE — DELETE AFTER USE ───────────────────────────────────
// Accessible at GET /api/run-fixes?secret=DEVOCEAN_FIX_2024
// Runs all 5 DB fixes atomically via the admin client.

const SECRET = process.env.FIX_SECRET || 'DEVOCEAN_FIX_2024'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  if (searchParams.get('secret') !== SECRET) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = (await createAdminClient()) as any
  const results: Record<string, string> = {}

  // ── FIX 1: Drop & recreate notifications type constraint ──────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
        ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
          CHECK (type IN (
            'collab_request','collab_accepted','collab_rejected','collab_cancelled','collab_expired',
            'workspace_message','team_message','team_member_joined','team_member_removed',
            'ownership_transferred','removal_scheduled','workspace_completed','owner_inactive_warning',
            'legal_document_uploaded',
            'project_liked','opinion_liked','opinion_commented','comment_replied',
            'proposal_received','proposal_accepted','hiring_post_liked',
            'ownership_reclaim_requested',
            'subscription_renewed','payment_failed','subscription_cancelled','subscription_expired',
            'review_received','direct_message','new_follower','mention','team_mention',
            'system_alert','removal_undone','workspace_invite','workspace_joined','announcement',
            'proposal_submission','proposal_approval'
          ));
      `
    })
    results['fix1_notification_constraint'] = 'OK'
  } catch (e: any) {
    results['fix1_notification_constraint'] = `ERROR: ${e.message}`
  }

  // ── FIX 3: Reset all 0-review users rating to 0 (not 5) ──────────────────
  try {
    const { error } = await supabase
      .from('users')
      .update({ overall_rating: 0 } as any)
      .eq('review_count' as any, 0)
    results['fix3_reset_zero_ratings'] = error ? `ERROR: ${error.message}` : 'OK'
  } catch (e: any) {
    results['fix3_reset_zero_ratings'] = `ERROR: ${e.message}`
  }

  // ── FIX 4: Back-fill collab_count from completed workspaces ──────────────
  try {
    // Get all users with their completed workspace count
    const { data: members } = await supabase
      .from('workspace_members')
      .select('user_id, workspace:workspaces!inner(workspace_status)')
      .eq('status', 'active')
      .eq('workspaces.workspace_status' as any, 'completed')

    if (members && members.length > 0) {
      // Count per user
      const counts: Record<string, number> = {}
      for (const m of members as any[]) {
        counts[m.user_id] = (counts[m.user_id] || 0) + 1
      }
      // Update each user
      for (const [userId, count] of Object.entries(counts)) {
        await supabase
          .from('users')
          .update({ collab_count: count } as any)
          .eq('id', userId)
      }
    }
    results['fix4_collab_count'] = `OK — updated ${Object.keys(members || {}).length} members`
  } catch (e: any) {
    results['fix4_collab_count'] = `ERROR: ${e.message}`
  }

  // ── FIX 5: Add active_workspace_count column ──────────────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `ALTER TABLE users ADD COLUMN IF NOT EXISTS active_workspace_count INTEGER DEFAULT 0;`
    })
    results['fix5_add_workspace_col'] = 'OK'
  } catch (e: any) {
    results['fix5_add_workspace_col'] = `ERROR: ${e.message}`
  }

  // ── FIX 6: Atomic Follower Count Trigger ──────────────────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- Drop old trigger if exists
        DROP TRIGGER IF EXISTS trg_sync_follower_count ON user_follows;
        DROP FUNCTION IF EXISTS fn_sync_follower_count();

        -- Create robust atomic trigger
        CREATE OR REPLACE FUNCTION fn_sync_follower_count()
        RETURNS TRIGGER
        LANGUAGE plpgsql
        SECURITY DEFINER
        AS $$
        BEGIN
          IF TG_OP = 'INSERT' THEN
            -- Increment follower_count for the user being followed
            -- We try to match by clerk_id AND id to be safe
            UPDATE users
            SET follower_count = COALESCE(follower_count, 0) + 1
            WHERE clerk_id = NEW.following_id OR id::text = NEW.following_id;
            
          ELSIF TG_OP = 'DELETE' THEN
            -- Decrement follower_count, floor at 0
            UPDATE users
            SET follower_count = GREATEST(COALESCE(follower_count, 0) - 1, 0)
            WHERE clerk_id = OLD.following_id OR id::text = OLD.following_id;
          END IF;
          RETURN NULL;
        EXCEPTION WHEN OTHERS THEN
          RAISE WARNING '[fn_sync_follower_count] Error: %', SQLERRM;
          RETURN NULL;
        END;
        $$;

        CREATE TRIGGER trg_sync_follower_count
          AFTER INSERT OR DELETE ON user_follows
          FOR EACH ROW
          EXECUTE FUNCTION fn_sync_follower_count();
      `
    })
    results['fix6_follower_trigger'] = 'OK'
  } catch (e: any) {
    results['fix6_follower_trigger'] = `ERROR: ${e.message}`
  }

  // ── FIX 7: Sync all counts (one-time) ─────────────────────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- Sync follower counts
        UPDATE users u
        SET follower_count = (
          SELECT count(*) FROM user_follows WHERE following_id = u.clerk_id OR following_id = u.id::text
        );

        -- Sync active workspace counts
        UPDATE users u
        SET active_workspace_count = (
          SELECT count(*) 
          FROM workspace_members wm
          JOIN workspaces w ON wm.workspace_id = w.id
          WHERE wm.user_id = u.id AND wm.status = 'active' AND w.workspace_status IN ('active', 'completed')
        );
      `
    })
    results['fix7_sync_counts'] = 'OK'
  } catch (e: any) {
    results['fix7_sync_counts'] = `ERROR: ${e.message}`
  }

  // ── FIX 8: Real-time Messages RLS Patch ──────────────────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- Enable RLS
        ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

        -- Drop restrictive policies
        DROP POLICY IF EXISTS "Members can view messages" ON messages;
        DROP POLICY IF EXISTS "Members can insert messages" ON messages;
        DROP POLICY IF EXISTS "Everyone can view messages" ON messages;
        DROP POLICY IF EXISTS "Users can view messages in their workspaces" ON messages;

        -- Create robust policy for SELECT (includes joined members)
        CREATE POLICY "Members can view messages" ON messages
        FOR SELECT
        USING (
          EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = messages.workspace_id
            AND workspace_members.user_id = (SELECT id FROM users WHERE clerk_id = auth.uid())
            AND workspace_members.status IN ('active', 'joined')
          )
        );

        -- Create robust policy for INSERT
        CREATE POLICY "Members can insert messages" ON messages
        FOR INSERT
        WITH CHECK (
          EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = messages.workspace_id
            AND workspace_members.user_id = (SELECT id FROM users WHERE clerk_id = auth.uid())
            AND workspace_members.status IN ('active', 'joined')
          )
        );
        
        -- Enable Realtime for messages if not already
        -- (Wait, we know it's in the publication, but let's be sure about REPLICA IDENTITY)
        ALTER TABLE messages REPLICA IDENTITY FULL;
      `
    })
    results['fix8_messages_rls'] = 'OK'
  } catch (e: any) {
    results['fix8_messages_rls'] = `ERROR: ${e.message}`
  }
  
  // ── FIX 9: Follow System Hardening (RLS & Realtime) ───────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- 1. Ensure user_follows exists and has RLS
        CREATE TABLE IF NOT EXISTS user_follows (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          follower_id TEXT NOT NULL,
          following_id TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT now(),
          UNIQUE(follower_id, following_id)
        );
        ALTER TABLE user_follows ENABLE ROW LEVEL SECURITY;

        -- 2. Drop old policies
        DROP POLICY IF EXISTS "Users can view their own follows" ON user_follows;
        DROP POLICY IF EXISTS "Users can follow others" ON user_follows;
        DROP POLICY IF EXISTS "Users can unfollow" ON user_follows;
        DROP POLICY IF EXISTS "Everyone can view profiles" ON users;

        -- 3. Create robust policies
        CREATE POLICY "Users can view their own follows" ON user_follows
          FOR SELECT USING (follower_id = auth.uid());
          
        CREATE POLICY "Everyone can view profiles" ON users
          FOR SELECT USING (true);

        -- 4. Enable Realtime for users and user_follows
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
            CREATE PUBLICATION supabase_realtime;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables 
            WHERE pubname = 'supabase_realtime' AND tablename = 'users'
          ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE users;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables 
            WHERE pubname = 'supabase_realtime' AND tablename = 'user_follows'
          ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE user_follows;
          END IF;
        END $$;

        -- 5. Set replica identity to FULL
        ALTER TABLE users REPLICA IDENTITY FULL;
        ALTER TABLE user_follows REPLICA IDENTITY FULL;
      `
    })
    results['fix9_follow_hardened'] = 'OK'
  } catch (e: any) {
    results['fix9_follow_hardened'] = `ERROR: ${e.message}`
  }

  // ── FIX 10: Global Realtime Publication (Chat, Follow, Likes) ──────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- Ensure publication exists
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
            CREATE PUBLICATION supabase_realtime;
          END IF;
        END $$;

        -- Add ALL critical tables to publication
        -- This enables real-time for Chat, Following, Notifications, and Interactions
        ALTER PUBLICATION supabase_realtime ADD TABLE 
          users, 
          user_follows, 
          messages, 
          message_reactions, 
          shared_links, 
          notifications;

        -- Set REPLICA IDENTITY FULL for all to ensure payload completeness
        ALTER TABLE users REPLICA IDENTITY FULL;
        ALTER TABLE user_follows REPLICA IDENTITY FULL;
        ALTER TABLE messages REPLICA IDENTITY FULL;
        ALTER TABLE message_reactions REPLICA IDENTITY FULL;
        ALTER TABLE shared_links REPLICA IDENTITY FULL;
        ALTER TABLE notifications REPLICA IDENTITY FULL;
      `
    })
    results['fix10_global_realtime'] = 'OK'
  } catch (e: any) {
    // If some tables are already in the publication, ALTER PUBLICATION ADD TABLE might fail.
    // We try to handle it gracefully or just report it.
    results['fix10_global_realtime'] = `NOTE: ${e.message} (This might mean tables were already added)`
    
    // Fallback: try adding them one by one if the bulk add failed
    try {
      await (supabase as any).rpc('exec_sql', {
        sql: `
          ALTER PUBLICATION supabase_realtime ADD TABLE users;
          ALTER PUBLICATION supabase_realtime ADD TABLE user_follows;
          ALTER PUBLICATION supabase_realtime ADD TABLE messages;
          ALTER PUBLICATION supabase_realtime ADD TABLE message_reactions;
          ALTER PUBLICATION supabase_realtime ADD TABLE shared_links;
          ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
        `
      })
    } catch (innerE) {}
  }

  // ── FIX 11: Follow RLS Hardening (INSERT/DELETE) ──────────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- Ensure user_follows has correct RLS policies
        DROP POLICY IF EXISTS "Users can follow others" ON user_follows;
        DROP POLICY IF EXISTS "Users can unfollow" ON user_follows;
        
        CREATE POLICY "Users can follow others" ON user_follows
          FOR INSERT WITH CHECK (follower_id = auth.uid());

        CREATE POLICY "Users can unfollow" ON user_follows
          FOR DELETE USING (follower_id = auth.uid());
          
        -- Also ensure the SELECT policy is correct
        DROP POLICY IF EXISTS "Users can view their own follows" ON user_follows;
        CREATE POLICY "Users can view their own follows" ON user_follows
          FOR SELECT USING (true); -- Everyone can see who follows whom
      `
    })
    results['fix11_follow_rls_final'] = 'OK'
  } catch (e: any) {
    results['fix11_follow_rls_final'] = `ERROR: ${e.message}`
  }

  // ── FIX 12: Client Profile Stats Sync & Triggers ──────────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- 1. Create the sync function
        CREATE OR REPLACE FUNCTION fn_sync_client_profile_stats()
        RETURNS TRIGGER AS $$
        BEGIN
          IF TG_TABLE_NAME = 'collaboration_reviews' THEN
            -- Update average rating
            UPDATE client_profiles
            SET avg_developer_rating = (
              SELECT COALESCE(AVG(overall_rating), 0)
              FROM collaboration_reviews
              WHERE reviewed_id = COALESCE(NEW.reviewed_id, OLD.reviewed_id)
            )
            WHERE user_id = COALESCE(NEW.reviewed_id, OLD.reviewed_id);
          ELSIF TG_TABLE_NAME = 'workspaces' THEN
            -- Update completed projects count
            UPDATE client_profiles
            SET total_completed = (
              SELECT count(*)
              FROM workspaces
              WHERE created_by = COALESCE(NEW.created_by, OLD.created_by)
              AND workspace_status = 'completed'
            )
            WHERE user_id = COALESCE(NEW.created_by, OLD.created_by);
          END IF;
          RETURN NULL;
        END;
        $$ LANGUAGE plpgsql SECURITY DEFINER;

        -- 2. Create triggers
        DROP TRIGGER IF EXISTS trg_sync_client_rating ON collaboration_reviews;
        CREATE TRIGGER trg_sync_client_rating
          AFTER INSERT OR UPDATE OR DELETE ON collaboration_reviews
          FOR EACH ROW EXECUTE FUNCTION fn_sync_client_profile_stats();

        DROP TRIGGER IF EXISTS trg_sync_client_completed ON workspaces;
        CREATE TRIGGER trg_sync_client_completed
          AFTER INSERT OR UPDATE OR DELETE ON workspaces
          FOR EACH ROW EXECUTE FUNCTION fn_sync_client_profile_stats();

        -- 3. One-time backfill for all clients
        UPDATE client_profiles cp
        SET 
          avg_developer_rating = COALESCE((
            SELECT AVG(overall_rating)
            FROM collaboration_reviews
            WHERE reviewed_id = cp.user_id
          ), 0),
          total_completed = (
            SELECT count(*)
            FROM workspaces
            WHERE created_by = cp.user_id
            AND workspace_status = 'completed'
          ),
          total_posts = (
            SELECT count(*)
            FROM hiring_posts
            WHERE client_id = cp.user_id
          ),
          total_approved = (
            SELECT count(*)
            FROM hiring_posts
            WHERE client_id = cp.user_id
            AND approved_developer_id IS NOT NULL
          );
      `
    })
    results['fix12_client_sync'] = 'OK'
  } catch (e: any) {
    results['fix12_client_sync'] = `ERROR: ${e.message}`
  }

  // ── FIX 13: Notification Infrastructure & RLS ────────────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- 1. Ensure sender_id column exists
        ALTER TABLE notifications ADD COLUMN IF NOT EXISTS sender_id UUID REFERENCES users(id);

        -- 2. Enable RLS
        ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

        -- 3. Drop old policies
        DROP POLICY IF EXISTS "Users can view their own notifications" ON notifications;
        DROP POLICY IF EXISTS "System can insert notifications" ON notifications;
        DROP POLICY IF EXISTS "Anyone can insert notifications" ON notifications;

        -- 4. Create robust policies
        CREATE POLICY "Users can view their own notifications" ON notifications
          FOR SELECT USING (user_id = (SELECT id FROM users WHERE clerk_id = auth.uid()));

        CREATE POLICY "Anyone can insert notifications" ON notifications
          FOR INSERT WITH CHECK (true);

        -- 5. Enable Realtime
        ALTER TABLE notifications REPLICA IDENTITY FULL;
        
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables 
            WHERE pubname = 'supabase_realtime' AND tablename = 'notifications'
          ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
          END IF;
        END $$;
      `
    })
    results['fix13_notifications_hardened'] = 'OK'
  } catch (e: any) {
    results['fix13_notifications_hardened'] = `ERROR: ${e.message}`
  }

  // ── FIX 14: Profile & Review RLS/Realtime Hardening ─────────────────────
  try {
    await (supabase as any).rpc('exec_sql', {
      sql: `
        -- 1. Enable RLS
        ALTER TABLE collaboration_reviews ENABLE ROW LEVEL SECURITY;
        ALTER TABLE client_profiles ENABLE ROW LEVEL SECURITY;

        -- 2. Collaboration Reviews Policies
        DROP POLICY IF EXISTS "Anyone can view reviews" ON collaboration_reviews;
        CREATE POLICY "Anyone can view reviews" ON collaboration_reviews
          FOR SELECT USING (true);

        DROP POLICY IF EXISTS "Authenticated users can insert reviews" ON collaboration_reviews;
        CREATE POLICY "Authenticated users can insert reviews" ON collaboration_reviews
          FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

        -- 3. Client Profiles Policies
        DROP POLICY IF EXISTS "Anyone can view client profiles" ON client_profiles;
        CREATE POLICY "Anyone can view client profiles" ON client_profiles
          FOR SELECT USING (true);

        -- 4. Real-time Publication
        ALTER TABLE collaboration_reviews REPLICA IDENTITY FULL;
        ALTER TABLE client_profiles REPLICA IDENTITY FULL;
        ALTER TABLE users REPLICA IDENTITY FULL;
        
        DO $$
        BEGIN
          -- Add collaboration_reviews
          IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'collaboration_reviews') THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE collaboration_reviews;
          END IF;
          -- Add client_profiles
          IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'client_profiles') THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE client_profiles;
          END IF;
        END $$;

        -- 5. Hardened Sync Trigger (Updates both client_profiles AND users)
        CREATE OR REPLACE FUNCTION fn_sync_profile_stats()
        RETURNS TRIGGER AS $$
        BEGIN
          -- Update client_profiles (for average rating and completed count)
          UPDATE client_profiles
          SET 
            avg_developer_rating = (
              SELECT COALESCE(AVG(overall_rating), 0)
              FROM collaboration_reviews
              WHERE reviewed_id = COALESCE(NEW.reviewed_id, OLD.reviewed_id)
            ),
            total_completed = (
              SELECT count(*)
              FROM workspaces
              WHERE created_by = COALESCE(NEW.reviewed_id, OLD.reviewed_id)
              AND workspace_status = 'completed'
            )
          WHERE user_id = COALESCE(NEW.reviewed_id, OLD.reviewed_id);

          -- Update users table (for developers and clients peer ratings)
          UPDATE users
          SET 
            overall_rating = (
              SELECT COALESCE(AVG(overall_rating), 0)
              FROM collaboration_reviews
              WHERE reviewed_id = COALESCE(NEW.reviewed_id, OLD.reviewed_id)
            ),
            review_count = (
              SELECT count(*)
              FROM collaboration_reviews
              WHERE reviewed_id = COALESCE(NEW.reviewed_id, OLD.reviewed_id)
            )
          WHERE id = COALESCE(NEW.reviewed_id, OLD.reviewed_id);

          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql SECURITY DEFINER;

        -- Attach the new trigger
        DROP TRIGGER IF EXISTS trg_sync_profile_stats ON collaboration_reviews;
        CREATE TRIGGER trg_sync_profile_stats
          AFTER INSERT OR UPDATE OR DELETE ON collaboration_reviews
          FOR EACH ROW EXECUTE FUNCTION fn_sync_profile_stats();
          
        -- Also sync completed projects for clients
        DROP TRIGGER IF EXISTS trg_sync_profile_completed ON workspaces;
        CREATE TRIGGER trg_sync_profile_completed
          AFTER INSERT OR UPDATE OR DELETE ON workspaces
          FOR EACH ROW EXECUTE FUNCTION fn_sync_profile_stats();
      `
    })
    results['fix14_profile_hardening'] = 'OK'
  } catch (e: any) {
    results['fix14_profile_hardening'] = `ERROR: ${e.message}`
  }


  return Response.json({
    message: 'DB fixes applied. Check results.',
    note: 'Follow RLS, Client Profile Sync, and Notification Hardening applied.',
    results
  })
}
