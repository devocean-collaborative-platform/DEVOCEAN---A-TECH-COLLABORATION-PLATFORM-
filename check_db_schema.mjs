import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function check() {
  const { data: res, error } = await supabase.rpc('execute_sql', { sql: "SELECT pg_get_triggerdef(oid) FROM pg_trigger WHERE tgname = 'trg_sync_follower_count';" })
  console.log('Trigger:', res, error)
  
  // also check if the function exists
  const { data: res2, error: err2 } = await supabase.rpc('execute_sql', { sql: "SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname = 'sync_follower_count';" })
  console.log('Function:', res2, err2)
}
check()
