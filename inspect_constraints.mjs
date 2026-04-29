import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function inspect() {
  const { data, error } = await supabase.rpc('execute_sql', {
    query: `
      SELECT 
        conname as constraint_name,
        pg_get_constraintdef(c.oid) as constraint_definition
      FROM 
        pg_constraint c 
      JOIN 
        pg_class t ON t.oid = c.conrelid
      WHERE 
        t.relname = 'client_profiles';
    `
  })
  
  if (error) {
    console.error('Error:', error)
  } else {
    console.log('Constraints:', JSON.stringify(data, null, 2))
  }
}
inspect()
