import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

async function runMigration() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  console.log('Running migration to add handled/status columns to notifications...');

  const { error } = await supabase.rpc('execute_sql', {
    sql_query: `
      ALTER TABLE public.notifications 
      ADD COLUMN IF NOT EXISTS handled BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS status TEXT;

      CREATE INDEX IF NOT EXISTS idx_notifications_handled ON public.notifications(handled);
    `
  });

  if (error) {
    // If RPC doesn't exist, try direct SQL if possible (Supabase doesn't usually allow this from SDK)
    // So we hope there is an 'execute_sql' function or we might need to use another way.
    // Alternatively, I can try to just insert a dummy with those columns to see if it fails.
    console.error('Error running migration via RPC:', error);
    console.log('Falling back to checking if columns exist via a query...');
    
    const { data, error: queryError } = await supabase.from('notifications').select('handled, status').limit(1);
    if (queryError) {
      console.log('Columns do not exist. Please run the following SQL in your Supabase Dashboard:');
      console.log(`
        ALTER TABLE public.notifications 
        ADD COLUMN IF NOT EXISTS handled BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS status TEXT;
        CREATE INDEX IF NOT EXISTS idx_notifications_handled ON public.notifications(handled);
      `);
      return;
    }
    console.log('Columns already exist.');
  } else {
    console.log('Migration successful.');
  }
}

runMigration();
