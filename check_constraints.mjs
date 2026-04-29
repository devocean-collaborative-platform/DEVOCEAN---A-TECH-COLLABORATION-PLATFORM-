import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function checkConstraints() {
  const { data, error } = await supabase.rpc('execute_sql', {
    sql: `
      SELECT 
        conname, 
        pg_get_constraintdef(c.oid) 
      FROM 
        pg_constraint c 
      JOIN 
        pg_namespace n ON n.oid = c.connamespace 
      WHERE 
        n.nspname = 'public' 
        AND conrelid = 'client_profiles'::regclass;
    `
  })
  
  if (error) {
    // If rpc is not available, try a raw query via another method or just list columns
    console.log('RPC failed, trying list_columns equivalent...');
    const { data: cols } = await supabase.from('client_profiles').select('*').limit(0)
    console.log('Columns:', Object.keys(cols?.[0] || {}))
  } else {
    console.log('Constraints:', data)
  }
}
checkConstraints()
