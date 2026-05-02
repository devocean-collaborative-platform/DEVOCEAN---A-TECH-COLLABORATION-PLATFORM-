import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

const supabase = createClient(supabaseUrl!, supabaseServiceKey!)

async function debugChat() {
  console.log('--- 🔍 NEBULA USER MAPPING DIAGNOSTIC ---')
  
  // 1. Check if the users table has clerk_id and id
  const { data: users, error: userError } = await supabase
    .from('users')
    .select('id, clerk_id, full_name')
    .limit(5)
  
  if (userError) {
    console.error('Error fetching users:', userError.message)
    return
  }

  console.log('User Mappings (UUID -> ClerkID):', users.map(u => ({
    uuid: u.id,
    clerk: u.clerk_id,
    name: u.full_name
  })))

  // 2. Check a specific workspace membership
  const { data: workspaces, error: wsError } = await supabase
    .from('workspaces')
    .select('id, name')
    .limit(1)

  if (workspaces && workspaces.length > 0) {
    const wsId = workspaces[0].id
    console.log(`Checking members for Workspace: ${workspaces[0].name} (${wsId})`)
    
    const { data: members, error: mError } = await supabase
      .from('workspace_members')
      .select('user_id, role, status')
      .eq('workspace_id', wsId)
    
    console.log('Members:', members)
  }

  console.log('--- DIAGNOSTIC COMPLETE ---')
}

debugChat()
