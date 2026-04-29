import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function applyMigration() {
  const { error } = await supabase.rpc('execute_sql', {
    sql: `
      ALTER TABLE client_profiles 
      ADD COLUMN IF NOT EXISTS project_types TEXT[],
      ADD COLUMN IF NOT EXISTS tech_domains TEXT[],
      ADD COLUMN IF NOT EXISTS budget_min INT,
      ADD COLUMN IF NOT EXISTS budget_max INT,
      ADD COLUMN IF NOT EXISTS auto_archive_days INT DEFAULT 30;
    `
  })
  if (error) {
    // If RPC doesn't exist, try common SQL commands via standard API if possible (usually not possible for DDL)
    console.error('Migration failed:', error.message);
  } else {
    console.log('Migration successful.');
  }
}
applyMigration()
