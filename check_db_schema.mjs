import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function check() {
  const { data: user } = await supabase.from('users').select('id, clerk_id').limit(1).single()
  console.log('Real User:', user);

  if (user) {
    let { error } = await supabase.from('client_profiles').insert({
      user_id: user.id, // UUID
      display_name: 'Test UUID'
    });
    console.log('UUID insert error:', error?.message);

    let { error: err2 } = await supabase.from('client_profiles').insert({
      user_id: user.clerk_id, // TEXT
      display_name: 'Test ClerkID'
    });
    console.log('ClerkID insert error:', err2?.message);
    
    // clean up
    await supabase.from('client_profiles').delete().eq('display_name', 'Test UUID');
    await supabase.from('client_profiles').delete().eq('display_name', 'Test ClerkID');
  }
}
check()
