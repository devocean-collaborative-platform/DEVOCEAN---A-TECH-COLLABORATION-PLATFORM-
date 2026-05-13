import { requireAuth } from '@/lib/auth'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { WorkspaceSidebar } from '@/components/workspace/WorkspaceSidebar'
import { WorkspaceHeader } from '@/components/workspace/WorkspaceHeader'
import { WorkspaceChat } from '@/components/workspace/WorkspaceChat'
import { WorkspaceViewManager } from '@/components/workspace/WorkspaceViewManager'
import { notFound, redirect } from 'next/navigation'
import type { WorkspaceMemberInfo } from '@/components/workspace/types'

export default async function WorkspacePage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params
  const user = await requireAuth()
  const supabase = await createAdminClient()

  // Verify membership using Admin Client with a robust join
  // This ensures we find the member regardless of whether the user_id column 
  // stores the Supabase UUID or the Clerk ID.
  const { data: membership } = await supabase
    .from('workspace_members')
    .select('id, role, status, users!inner(clerk_id)')
    .eq('workspace_id', workspaceId)
    .eq('users.clerk_id', user.clerk_id)
    .in('status', ['active', 'joined'])
    .maybeSingle() as any


  if (!membership) {
    redirect('/active-team')
  }

  // Fetch Workspace
  const { data: workspace } = await supabase
    .from('workspaces')
    .select('*')
    .eq('id', workspaceId)
    .single()

  if (!workspace) notFound()

  // Fetch Members
  const { data: membersObj } = await supabase
    .from('workspace_members')
    .select(`
      id, role, status,
      users:users!workspace_members_user_id_fkey ( id, full_name, avatar_url, current_status, last_active_at )
    `)
    .eq('workspace_id', workspaceId)
    .in('status', ['active', 'joined'])

  const members = (membersObj as unknown as WorkspaceMemberInfo[]) || []


  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-[#060606]">
      <WorkspaceSidebar 
        workspace={workspace as any} 
        members={members} 
        myRole={membership.role ?? 'member'} 
        myMembership={membership as any}
      />
      
      <WorkspaceViewManager 
        workspace={workspace as any} 
        members={members} 
        myRole={membership.role ?? 'member'} 
        currentUserId={user.id} 
      />
    </div>
  )
}
