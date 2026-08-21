import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase credentials')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function run() {
  const sql = `
CREATE OR REPLACE FUNCTION fn_enforce_direct_message_pro()
RETURNS TRIGGER AS $$
DECLARE
  v_plan     TEXT;
  v_role     TEXT;
  v_is_admin BOOLEAN;
  v_is_reply BOOLEAN;
  v_is_workspace_owner BOOLEAN;
BEGIN
  -- Admin bypass
  SELECT EXISTS (
    SELECT 1 FROM admin_accounts
    WHERE  user_id   = NEW.sender_id
      AND  is_active = TRUE
  ) INTO v_is_admin;

  IF v_is_admin THEN
    RETURN NEW;
  END IF;

  -- Look up the sender's developer plan and role
  SELECT developer_plan, user_role INTO v_plan, v_role
  FROM   users
  WHERE  id = NEW.sender_id;

  -- Clients and Admins can always send DMs
  IF v_role IN ('client', 'admin') THEN
    RETURN NEW;
  END IF;

  IF v_plan IS NOT DISTINCT FROM 'developer_pro' THEN
    RETURN NEW;
  END IF;

  -- Check if they are replying to an existing DM from the receiver
  SELECT EXISTS (
    SELECT 1 FROM direct_messages
    WHERE sender_id = NEW.receiver_id AND receiver_id = NEW.sender_id
  ) INTO v_is_reply;

  IF v_is_reply THEN
    RETURN NEW;
  END IF;

  -- Check if they are a workspace owner
  SELECT EXISTS (
    SELECT 1 FROM workspace_subscriptions
    WHERE owner_user_id = NEW.sender_id AND status IN ('active', 'trialing')
  ) INTO v_is_workspace_owner;

  IF v_is_workspace_owner THEN
    RETURN NEW;
  END IF;

  -- Otherwise, reject
  RAISE EXCEPTION
    'DM_REQUIRES_PRO: Direct messaging requires Developer Pro subscription.'
    USING ERRCODE = 'P0022';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
  `

  console.log('Executing SQL...')
  const { data, error } = await supabase.rpc('execute_sql', { sql_query: sql })
  
  if (error) {
    console.error('Error executing SQL:', error)
  } else {
    console.log('Success:', data)
  }
}

run()
