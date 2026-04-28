import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkUsers() {
    const { data, error } = await supabase.from('users').select('id, email, user_role, role_locked').limit(20);
    if (error) console.error(error);
    else console.log(JSON.stringify(data, null, 2));
}

checkUsers();
