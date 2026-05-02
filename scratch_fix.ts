import { createAdminClient } from './src/lib/supabase/server'

async function fixData() {
  console.log('Starting member status and security alignment...')
  const admin = await createAdminClient()

  // 1. Force sync all 'joined' to 'active' in workspace_members
  const { data, error } = await admin
    .from('workspace_members')
    .update({ status: 'active' })
    .eq('status', 'joined')
    .select()

  if (error) {
    console.error('Error updating statuses:', error)
  } else {
    console.log(`Updated ${data?.length || 0} members to "active" status.`)
  }

  console.log('Alignment complete.')
}

fixData().catch(console.error)
