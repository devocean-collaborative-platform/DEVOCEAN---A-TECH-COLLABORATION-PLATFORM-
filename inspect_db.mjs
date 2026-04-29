import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import { join } from 'path'

dotenv.config({ path: join(process.cwd(), '.env.local') })

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function inspect() {
  const { data: users, error: uErr } = await supabase.from('users').select('*').limit(5)
  console.log('Users Sample:', users)

  const { data: profiles, error: pErr } = await supabase.from('client_profiles').select('*').limit(5)
  console.log('Client Profiles Sample:', profiles)
  
  // Check foreign key info via SQL if possible? No, but let's try to insert manually
  if (users && users.length > 0) {
      const testUser = users[0];
      console.log('Attempting upsert for user:', testUser.id);
      const { error } = await supabase.from('client_profiles').upsert({
          user_id: testUser.id,
          display_name: 'Test Upsert ' + Date.now(),
          timezone: 'UTC'
      }, { onConflict: 'user_id' });
      
      if (error) {
          console.error('Upsert Error:', error);
      } else {
          console.log('Upsert Success!');
      }
  }
}
inspect()
