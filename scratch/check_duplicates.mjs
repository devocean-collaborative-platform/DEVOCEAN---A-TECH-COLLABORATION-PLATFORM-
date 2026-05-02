
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function inspectUsers() {
  const { data: users, error } = await supabase
    .from('users')
    .select('id, clerk_id, onboarding_done, user_role, username')
    .order('created_at', { ascending: false })
    .limit(5);

  if (error) {
    console.error('Error fetching users:', error);
    return;
  }

  console.log('Recent Users:');
  console.table(users);

  // Check for duplicate clerk_ids
  const clerkIds = users.map(u => u.clerk_id);
  const duplicates = clerkIds.filter((item, index) => clerkIds.indexOf(item) !== index);
  if (duplicates.length > 0) {
    console.warn('CRITICAL: Duplicate clerk_ids found:', duplicates);
  } else {
    console.log('No duplicate clerk_ids found in recent users.');
  }
}

inspectUsers();
