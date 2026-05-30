import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config({path: '.env.local'});
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
async function main() {
  const {data: user} = await supabase.from('users').select('id, clerk_id').limit(1).single();
  if(!user) return console.log('no user');
  const {error} = await supabase.from('users').update({
    username: 'deleted_12345',
    email: 'deleted_12345@deleted.local',
    clerk_id: 'deleted_' + user.clerk_id,
    is_active: false
  }).eq('id', user.id);
  console.log('Error:', error);
}
main();
