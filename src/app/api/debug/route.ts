import { createAdminClient } from '@/lib/supabase/server'
import { NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  // Only allow this in dev
  if (process.env.NODE_ENV === 'production') {
    return Response.json({ error: 'Forbidden' }, { status: 403 })
  }
  
  try {
    const adminClient = await createAdminClient()
    
    const sql = `
      DROP TRIGGER IF EXISTS trigger_enforce_save_pro ON saved_profiles;
      DROP FUNCTION IF EXISTS fn_enforce_save_profile_pro() CASCADE;

      CREATE OR REPLACE FUNCTION fn_enforce_save_profile_pro()
      RETURNS TRIGGER AS $$
      DECLARE
        v_plan          TEXT;
        v_is_admin      BOOLEAN;
        v_has_workspace BOOLEAN;
      BEGIN
        -- Admin bypass
        SELECT EXISTS (
          SELECT 1 FROM admin_accounts
          WHERE  user_id   = NEW.user_id
            AND  is_active = TRUE
        ) INTO v_is_admin;

        IF v_is_admin THEN
          RETURN NEW;
        END IF;

        -- Look up the user developer plan
        SELECT developer_plan INTO v_plan
        FROM   users
        WHERE  id = NEW.user_id;

        -- Allow developer_pro
        IF v_plan = 'developer_pro' THEN
          RETURN NEW;
        END IF;

        -- Also allow users who own an active workspace subscription
        SELECT EXISTS (
          SELECT 1 FROM workspace_subscriptions
          WHERE  owner_user_id = NEW.user_id
            AND  status IN ('active', 'trialing')
        ) INTO v_has_workspace;

        IF v_has_workspace THEN
          RETURN NEW;
        END IF;

        RAISE EXCEPTION
          'SAVE_REQUIRES_PRO: Saving profiles requires Developer Pro subscription.'
          USING ERRCODE = 'P0023';
      END;
      $$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

      CREATE TRIGGER trigger_enforce_save_pro
        BEFORE INSERT ON saved_profiles
        FOR EACH ROW
        EXECUTE FUNCTION fn_enforce_save_profile_pro();
    `
    
    // We need to use the rpc or pg call — with adminClient we use raw sql via rpc
    const { error } = await adminClient.rpc('exec_sql', { sql_query: sql })
    
    if (error) {
      return Response.json({ error: 'rpc failed', details: error })
    }
    
    return Response.json({ success: true, message: 'Trigger updated successfully' })
  } catch (err: any) {
    return Response.json({ error: err.message || String(err) })
  }
}
