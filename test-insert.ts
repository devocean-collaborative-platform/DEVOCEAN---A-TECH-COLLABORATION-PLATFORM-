import { createClient } from '@supabase/supabase-js';
require('dotenv').config({path: '.env.local'});
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
async function main() {
  const res = await supabase.from('users').insert({
    clerk_id: 'test_clerk_id',
    full_name: 'Test',
    username: 'test_user123',
    email: 'test@example.com',
    avatar_url: '',
    user_role: 'developer',
    onboarding_done: false
  }).select('id').single();
  console.log(JSON.stringify(res, null, 2));
}
main();
