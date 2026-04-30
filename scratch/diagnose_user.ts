import { createClient } from './src/lib/supabase/server.ts';
import { auth } from '@clerk/nextjs/server';

async function diagnose() {
  const { userId } = await auth();
  console.log('Clerk User ID:', userId);
  
  if (!userId) {
    console.log('Not logged in via Clerk');
    return;
  }

  const supabase = await createClient();
  const { data: user, error } = await supabase
    .from('users')
    .select('*')
    .eq('clerk_id', userId)
    .single();

  if (error) {
    console.log('Error fetching user from DB:', error.message);
    if (error.code === 'PGRST116') {
      console.log('User not found in "users" table');
    }
  } else {
    console.log('User found in DB:', JSON.stringify(user, null, 2));
  }
}

// Note: This script won't run directly here because of Clerk auth and server environment.
// But I can use it as a template for a server action.
