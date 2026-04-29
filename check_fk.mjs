import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function checkFk() {
  const { data, error } = await supabase.rpc('execute_sql', {
    sql: `
      SELECT
          confrelid::regclass AS referenced_table,
          af.attname AS referenced_column
      FROM pg_constraint c
      JOIN pg_attribute af ON af.attrelid = c.confrelid AND af.attnum = ANY(c.confkey)
      WHERE c.conrelid = 'client_profiles'::regclass AND c.contype = 'f';
    `
  })
  console.log('FK Info:', data || error)
}
checkFk()
