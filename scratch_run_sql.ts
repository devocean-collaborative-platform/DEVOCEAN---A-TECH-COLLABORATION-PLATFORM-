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
-- 1. Add new columns to opinions table
ALTER TABLE opinions ADD COLUMN IF NOT EXISTS signal_type TEXT DEFAULT 'general';
ALTER TABLE opinions ADD COLUMN IF NOT EXISTS build_log_id UUID;
ALTER TABLE opinions ADD COLUMN IF NOT EXISTS tech_requirements JSONB;

-- 2. Create build_logs table
CREATE TABLE IF NOT EXISTS build_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed')),
    last_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Add foreign key from opinions to build_logs
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE constraint_name = 'opinions_build_log_id_fkey'
    ) THEN
        ALTER TABLE opinions
        ADD CONSTRAINT opinions_build_log_id_fkey
        FOREIGN KEY (build_log_id) REFERENCES build_logs(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 4. Create signal_helpers table
CREATE TABLE IF NOT EXISTS signal_helpers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    opinion_id UUID NOT NULL REFERENCES opinions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(opinion_id, user_id)
);

-- RLS for build_logs
ALTER TABLE build_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "build_logs_select" ON build_logs;
CREATE POLICY "build_logs_select" ON build_logs FOR SELECT USING (true);

DROP POLICY IF EXISTS "build_logs_insert" ON build_logs;
CREATE POLICY "build_logs_insert" ON build_logs FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "build_logs_update" ON build_logs;
CREATE POLICY "build_logs_update" ON build_logs FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "build_logs_delete" ON build_logs;
CREATE POLICY "build_logs_delete" ON build_logs FOR DELETE USING (auth.uid() = user_id);

-- RLS for signal_helpers
ALTER TABLE signal_helpers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "signal_helpers_select" ON signal_helpers;
CREATE POLICY "signal_helpers_select" ON signal_helpers FOR SELECT USING (true);

DROP POLICY IF EXISTS "signal_helpers_insert" ON signal_helpers;
CREATE POLICY "signal_helpers_insert" ON signal_helpers FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "signal_helpers_delete" ON signal_helpers;
CREATE POLICY "signal_helpers_delete" ON signal_helpers FOR DELETE USING (auth.uid() = user_id);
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
