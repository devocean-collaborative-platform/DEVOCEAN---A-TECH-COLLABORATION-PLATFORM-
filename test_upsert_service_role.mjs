import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing credentials")
  process.exit(1)
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

async function testUpsert() {
  const { data: users, error: usersError } = await supabaseAdmin.from('users').select('id').limit(2)
  if (usersError || users.length < 2) {
    console.error("Failed to fetch users", usersError)
    return
  }

  const dummyUserId1 = users[0].id
  const dummyUserId2 = users[1].id
  
  // Create a workspace
  const { data: ws, error: wsError } = await supabaseAdmin.from('workspaces').insert({
    name: 'Test Workspace',
    created_by: dummyUserId1,
    tech_domain: 'Web',
    project_type: 'personal',
    workspace_status: 'pending'
  }).select('id').single()

  if (wsError || !ws) {
    console.error("Failed to create workspace:", wsError)
    return
  }

  const workspaceId = ws.id

  // Add user 1 as owner
  await supabaseAdmin.from('workspace_members').insert({
    workspace_id: workspaceId,
    user_id: dummyUserId1,
    role: 'owner',
    status: 'active'
  })

  console.log("Upserting user 2 for the first time...")
  const { data: m1, error: e1 } = await supabaseAdmin.from('workspace_members').upsert({
    workspace_id: workspaceId,
    user_id: dummyUserId2,
    role: 'member',
    status: 'active'
  }, { onConflict: 'workspace_id,user_id' })

  console.log("Result 1:", e1 || "Success")

  console.log("Upserting user 2 for the SECOND time (simulating re-joining/conflict)...")
  const { data: m2, error: e2 } = await supabaseAdmin.from('workspace_members').upsert({
    workspace_id: workspaceId,
    user_id: dummyUserId2,
    role: 'member',
    status: 'active'
  }, { onConflict: 'workspace_id,user_id' })

  console.log("Result 2:", e2 || "Success")

  // Cleanup
  await supabaseAdmin.from('workspaces').delete().eq('id', workspaceId)
}

testUpsert()
