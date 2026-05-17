import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { checkAccountStatus } from '@/lib/auth'

// ─────────────────────────────────────────────────────────────────────────────
// POST   /api/users/[userId]/follow   → Follow a developer
// DELETE /api/users/[userId]/follow   → Unfollow a developer
//
// [userId] = target user's Supabase UUID (profile.id)
//
// This route is 100% self-sufficient:
//   - Follower count is updated directly here (not in a trigger)
//   - Notifications are inserted here (not in a trigger)
//   - All writes use the service-role admin client (bypasses all RLS)
//   - The DB trigger is a safety fallback only — its failure never blocks follows
// ─────────────────────────────────────────────────────────────────────────────

interface RouteParams {
  params: Promise<{ userId: string }>
}

/**
 * Helper to resolve Clerk ID to Supabase UUID
 */
async function getSupabaseUserId(clerkId: string) {
  const supabase = await createAdminClient()
  const { data, error } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .single()
  
  if (error || !data) return null
  return data.id
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const { userId: callerClerkId } = await auth()
    if (!callerClerkId) return NextResponse.json({ isFollowing: false }, { status: 200 })

    const { userId: targetUserIdParam } = await params
    if (!targetUserIdParam) return NextResponse.json({ error: 'Target user ID required' }, { status: 400 })

    const supabase = await createAdminClient()

    // 1. Resolve BOTH users' full identities (UUID + Clerk ID)
    // This handles cases where targetUserIdParam is either a UUID or a Clerk ID
    const [targetResult, callerResult] = await Promise.all([
      supabase
        .from('users')
        .select('id, clerk_id')
        .or(`id.eq.${targetUserIdParam},clerk_id.eq.${targetUserIdParam}`)
        .maybeSingle(),
      supabase
        .from('users')
        .select('id, clerk_id')
        .eq('clerk_id', callerClerkId)
        .maybeSingle()
    ])

    if (targetResult.error || !targetResult.data) {
      console.warn('[follow/GET] Target user not found:', targetUserIdParam)
      return NextResponse.json({ isFollowing: false }, { status: 200 })
    }

    const targetUser = targetResult.data as { id: string; clerk_id: string }
    const callerUser = callerResult.data as { id: string; clerk_id: string } | null

    const targetIds = [targetUser.id, targetUser.clerk_id].filter(Boolean)
    const callerIds = [callerClerkId]
    if (callerUser) callerIds.push(callerUser.id)

    // 2. Check follow record with ANY combination of IDs
    // user_follows stores clerk_ids by default, but some older records might have UUIDs
    const { data: existing, error: checkError } = await supabase
      .from('user_follows' as any)
      .select('id')
      .in('follower_id', callerIds)
      .in('following_id', targetIds)
      .maybeSingle()

    if (checkError) {
      console.error('[follow/GET] Check error:', checkError)
      return NextResponse.json({ isFollowing: false }, { status: 200 })
    }

    return NextResponse.json({ isFollowing: !!existing }, { status: 200 })
  } catch (err) {
    console.error('[follow/GET] unexpected error:', err)
    return NextResponse.json({ isFollowing: false }, { status: 200 })
  }
}

// ─── POST: Follow ────────────────────────────────────────────────────────────
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    // 1. Authenticate caller via Clerk
    const { userId: callerClerkId } = await auth()
    if (!callerClerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Enforce account security verification for ban/suspension
    const accountStatusResponse = await checkAccountStatus(callerClerkId)
    if (accountStatusResponse) return accountStatusResponse

    const { userId: targetSupabaseId } = await params
    if (!targetSupabaseId) {
      return NextResponse.json({ error: 'Target user ID required' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // 2. Fetch BOTH users in one go — resolves UUIDs ↔ clerk_ids
    const [targetResult, callerResult] = await Promise.all([
      supabase
        .from('users')
        .select('id, clerk_id, full_name, avatar_url, primary_domain, username, follower_count')
        .eq('id', targetSupabaseId)
        .single(),
      supabase
        .from('users')
        .select('id, full_name, avatar_url, primary_domain, username')
        .eq('clerk_id', callerClerkId)
        .single(),
    ])

    if (targetResult.error || !targetResult.data) {
      console.error('[follow/POST] target lookup failed:', targetResult.error)
      return NextResponse.json({ error: 'Target user not found' }, { status: 404 })
    }
    if (callerResult.error || !callerResult.data) {
      console.error('[follow/POST] caller lookup failed:', callerResult.error)
      return NextResponse.json(
        { error: 'Your profile is not synced yet. Please try again.' },
        { status: 400 }
      )
    }

    const target = targetResult.data as any
    const caller = callerResult.data as any
    const targetClerkId: string = target.clerk_id

    // 3. Prevent self-follow
    if (callerClerkId === targetClerkId) {
      return NextResponse.json({ error: 'You cannot follow yourself' }, { status: 400 })
    }

    const followerIds = [callerClerkId, caller.id]
    const followingIds = [targetClerkId, target.id]
    
    const { data: existing } = await supabase
      .from('user_follows' as any)
      .select('id')
      .in('follower_id', followerIds)
      .in('following_id', followingIds)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({ message: 'Already following', alreadyFollowing: true }, { status: 200 })
    }

    // 5. Insert follow record — the trigger is now a simple follower_count
    //    updater with EXCEPTION handling, so it will NEVER crash this insert.
    const { error: insertError } = await supabase
      .from('user_follows' as any)
      .insert({ follower_id: callerClerkId, following_id: targetClerkId })

    if (insertError) {
      console.error('[follow/POST] insert error:', insertError)
      return NextResponse.json(
        { error: 'Failed to follow user', details: insertError.message },
        { status: 500 }
      )
    }

    // 6. STRICT MANUAL UPDATE: Increment follower_count directly
    // This serves as a fail-safe in case the database trigger (fn_sync_follower_count) 
    // is delayed or missing in the target environment.
    try {
      await supabase
        .from('users')
        .update({ follower_count: (target.follower_count || 0) + 1 } as any)
        .eq('id', target.id);
      console.log(`[DEVOCEAN] 📈 Manually incremented follower_count for ${target.id}`);
    } catch (e) {
      console.error('[DEVOCEAN] ❌ Manual follower_count increment failed:', e);
    }


    // 7. Insert notification
    console.log(`[DEVOCEAN] 🔔 Creating new_follower notification for ${target.id} from ${caller.id}`);
    const { error: notifError } = await supabase
      .from('notifications' as any)
      .insert({
        user_id: target.id,
        sender_id: caller.id,
        type: 'new_follower',
        reference_type: 'users',
        reference_id: caller.id, // Fixed: Changed from callerClerkId to caller.id because reference_id requires a UUID
        message: `${caller.full_name ?? 'Someone'} started following you`,
        action_data: {
          follower_clerk_id: callerClerkId,
          follower_uuid: caller.id,
          follower_id: callerClerkId,
          follower_name: caller.full_name,
          follower_avatar: caller.avatar_url,
          follower_domain: caller.primary_domain,
          follower_username: caller.username,
          sender_id: caller.id,
          sender_name: caller.full_name,
          sender_avatar: caller.avatar_url,
          sender_role: caller.primary_domain,
        },
        is_read: false,
      })

    if (notifError) {
      console.error('[follow/POST] ❌ Notification insert failed:', notifError)
    } else {
      console.log('[follow/POST] ✅ Notification inserted successfully');
    }

    return NextResponse.json({ message: 'Followed successfully' }, { status: 201 })
  } catch (err: any) {
    console.error('[follow/POST] unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── DELETE: Unfollow ────────────────────────────────────────────────────────
export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    // 1. Authenticate caller via Clerk
    const { userId: callerClerkId } = await auth()
    if (!callerClerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Enforce account security verification for ban/suspension
    const accountStatusResponse = await checkAccountStatus(callerClerkId)
    if (accountStatusResponse) return accountStatusResponse

    const { userId: targetSupabaseId } = await params
    if (!targetSupabaseId) {
      return NextResponse.json({ error: 'Target user ID required' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // 2. Resolve target UUID → clerk_id
    const { data: targetUser, error: targetError } = await supabase
      .from('users')
      .select('id, clerk_id, follower_count')
      .eq('id', targetSupabaseId)
      .single()

    if (targetError || !targetUser) {
      console.error('[follow/DELETE] target lookup failed:', targetError)
      return NextResponse.json({ error: 'Target user not found' }, { status: 404 })
    }

    const tu = targetUser as any
    const targetClerkId: string = tu.clerk_id

    const [callerResult] = await Promise.all([
      supabase
        .from('users')
        .select('id')
        .eq('clerk_id', callerClerkId)
        .single(),
    ])

    const caller = callerResult.data as any
    const followerIds = [callerClerkId, caller?.id].filter(Boolean)
    const followingIds = [targetClerkId, tu.id]

    const { error: deleteError } = await supabase
      .from('user_follows' as any)
      .delete()
      .in('follower_id', followerIds)
      .in('following_id', followingIds)

    if (deleteError) {
      console.error('[follow/DELETE] delete error:', deleteError)
      return NextResponse.json(
        { error: 'Failed to unfollow user', details: deleteError.message },
        { status: 500 }
      )
    }

    // 4. STRICT MANUAL UPDATE: Decrement follower_count directly
    // This serves as a fail-safe in case the database trigger (fn_handle_user_follow_sync)
    // is delayed or missing in the target environment.
    try {
      await supabase
        .from('users')
        .update({ follower_count: Math.max((tu.follower_count || 0) - 1, 0) } as any)
        .eq('id', tu.id);
      console.log(`[DEVOCEAN] 📉 Manually decremented follower_count for ${tu.id}`);
    } catch (e) {
      console.error('[DEVOCEAN] ❌ Manual follower_count decrement failed:', e);
    }

    return NextResponse.json({ message: 'Unfollowed successfully' }, { status: 200 })
  } catch (err: any) {
    console.error('[follow/DELETE] unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
