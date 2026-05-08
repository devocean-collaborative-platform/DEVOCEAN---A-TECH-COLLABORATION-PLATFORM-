/**
 * GET /api/users/[userId]/completed-projects
 * Returns completed workspaces for a client user.
 * Uses adminClient to bypass RLS that restricts completed workspace rows.
 */

import { NextRequest } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId: clerkId } = await auth()
  if (!clerkId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { userId } = await params
  const adminClient = await createAdminClient()

  const { data: completedWorkspaces, error } = await adminClient
    .from('workspaces')
    .select(`
      id, 
      name, 
      updated_at,
      workspace_members (
        role,
        user:users (
          full_name
        )
      )
    `)
    .eq('created_by', userId)
    .or('workspace_status.eq.completed,workspace_status.eq.Completed')
    .order('updated_at', { ascending: false })
    .limit(20)

  if (error) {
    console.error('[completed-projects] error:', error)
    return Response.json({ error: 'Failed to fetch' }, { status: 500 })
  }

  const projects = (completedWorkspaces || []).map((w: any) => {
    // Find a member who is likely the developer (not the owner, or just the first other member)
    const developerMember = w.workspace_members?.find((m: any) => m.role !== 'owner' && m.user?.full_name) 
      || w.workspace_members?.find((m: any) => m.user?.full_name);
    
    return {
      id: w.id,
      title: w.name,
      developer_name: developerMember?.user?.full_name || 'Team Member',
      completed_at: w.updated_at
        ? new Date(w.updated_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        : 'Recently',
      rating: 5
    }
  })

  return Response.json({ projects })
}
