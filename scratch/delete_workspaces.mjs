import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const env = fs.readFileSync('.env.local', 'utf8');
const getEnv = (key) => env.split('\n').find(l => l.startsWith(key))?.split('=')[1]?.trim();

const url = getEnv('NEXT_PUBLIC_SUPABASE_URL');
const key = getEnv('SUPABASE_SERVICE_ROLE_KEY');

const supabase = createClient(url, key);

async function deleteAllWorkspaces() {
  console.log('Fetching workspaces to delete...');
  
  // Try to delete all workspaces directly. If there's an RLS issue we are using Service Key so it bypasses RLS.
  // We need to handle pagination or just delete where id is not null.
  
  // Supabase delete requires a filter.
  const { data, error } = await supabase.from('workspaces').delete().neq('id', '00000000-0000-0000-0000-000000000000').select('id');
  
  if (error) {
    console.error('Error deleting workspaces directly:', error);
    // If foreign key constraint fails without CASCADE, we might need to delete members/messages first.
    return;
  }
  
  console.log(`Successfully deleted ${data.length} workspaces and all cascaded data.`);
}

deleteAllWorkspaces();
