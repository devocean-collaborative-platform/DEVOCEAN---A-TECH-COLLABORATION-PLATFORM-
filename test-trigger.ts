import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import * as fs from 'fs';
import * as path from 'path';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// The migration SQL statements we want to apply
const statements = [
  // Drop all possible broken triggers on users table
  `DROP TRIGGER IF EXISTS on_user_created ON public.users`,
  `DROP TRIGGER IF EXISTS trg_on_user_created ON public.users`,
  `DROP TRIGGER IF EXISTS trigger_on_user_created ON public.users`,
  `DROP TRIGGER IF EXISTS user_created_trigger ON public.users`,
  `DROP TRIGGER IF EXISTS trg_create_subscription ON public.users`,
  `DROP TRIGGER IF EXISTS trigger_create_subscription ON public.users`,
  `DROP TRIGGER IF EXISTS create_subscription_trigger ON public.users`,
  `DROP TRIGGER IF EXISTS trg_init_subscription ON public.users`,
  `DROP TRIGGER IF EXISTS trigger_init_subscription ON public.users`,
  `DROP TRIGGER IF EXISTS init_subscription_trigger ON public.users`,
  `DROP TRIGGER IF EXISTS trg_user_subscription ON public.users`,
  `DROP TRIGGER IF EXISTS trigger_user_subscription ON public.users`,
  `DROP TRIGGER IF EXISTS user_subscription_trigger ON public.users`,
  `DROP TRIGGER IF EXISTS trg_new_user_subscription ON public.users`,
  `DROP TRIGGER IF EXISTS after_user_insert ON public.users`,
  `DROP TRIGGER IF EXISTS before_user_insert ON public.users`,
  `DROP TRIGGER IF EXISTS handle_new_user ON public.users`,
  `DROP TRIGGER IF EXISTS trg_handle_new_user ON public.users`,
  // Drop orphaned functions
  `DROP FUNCTION IF EXISTS fn_create_user_subscription() CASCADE`,
  `DROP FUNCTION IF EXISTS fn_init_user_subscription() CASCADE`,
  `DROP FUNCTION IF EXISTS fn_on_user_created() CASCADE`,
  `DROP FUNCTION IF EXISTS create_user_subscription() CASCADE`,
  `DROP FUNCTION IF EXISTS init_user_subscription() CASCADE`,
  `DROP FUNCTION IF EXISTS on_user_created() CASCADE`,
  `DROP FUNCTION IF EXISTS handle_new_user() CASCADE`,
  `DROP FUNCTION IF EXISTS fn_handle_new_user() CASCADE`,
  // Create the user_subscriptions table as a safety net
  `CREATE TABLE IF NOT EXISTS public.user_subscriptions (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL,
    plan       text NOT NULL DEFAULT 'free',
    status     text NOT NULL DEFAULT 'active',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_subscriptions TO authenticated`,
  `GRANT ALL ON public.user_subscriptions TO service_role`,
];

async function applySQL(sql: string): Promise<{ ok: boolean; body: string }> {
  // Supabase exposes a pg endpoint for running arbitrary SQL only via the management API
  // We can use the /rest/v1/rpc approach with a function we create
  // Best approach: use the Supabase management API /v1/projects/{ref}/database/query
  const projectRef = SUPABASE_URL.match(/https:\/\/([^.]+)\.supabase\.co/)?.[1];
  if (!projectRef) throw new Error('Could not extract project ref from URL');

  // Note: This requires the service_role key for the management API
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  });
  const body = await res.text();
  return { ok: res.ok, body };
}

async function main() {
  console.log('Applying trigger fix migration...\n');
  let allOk = true;
  for (const stmt of statements) {
    const shortStmt = stmt.split('\n')[0].trim().substring(0, 80);
    const result = await applySQL(stmt);
    if (result.ok || result.body.includes('does_not_exist') || result.body.includes('does not exist')) {
      console.log(`✓ OK: ${shortStmt}`);
    } else {
      console.log(`✗ FAIL: ${shortStmt}`);
      console.log(`  Response: ${result.body.substring(0, 200)}`);
      allOk = false;
    }
  }
  console.log('\n' + (allOk ? '✅ All statements applied successfully!' : '⚠️  Some statements may have failed - check above'));
  
  // Now verify the fix works by trying an insert
  console.log('\nVerifying fix with test insert...');
  const { createClient } = await import('@supabase/supabase-js');
  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const testId = `test_fix_verify_${Date.now()}`;
  const { data, error } = await supabase.from('users').insert({
    clerk_id: testId,
    full_name: 'Fix Verify Test',
    username: `fix_verify_${Date.now()}`,
    email: `fix_verify_${Date.now()}@test.com`,
    avatar_url: '',
    user_role: 'developer',
    onboarding_done: false,
  }).select('id').single();
  
  if (error) {
    console.log('❌ Insert still failing:', error.message);
  } else {
    console.log('✅ Insert SUCCESS! User created with id:', data.id);
    // Cleanup
    await supabase.from('users').delete().eq('id', data.id);
    console.log('✅ Test user cleaned up');
  }
}

main().catch(console.error);
