import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function checkChecks() {
  const { data, error } = await supabase.rpc('execute_sql', {
    sql: `
      SELECT conname, pg_get_constraintdef(oid)
      FROM pg_constraint
      WHERE contype = 'c' AND conrelid = 'client_profiles'::regclass;
    `
  })
  console.log('Check Constraints:', data || error)
}
checkChecks()
