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

  // 1. Get all workspace IDs where this user is a member
  const { data: memberships } = await adminClient
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', userId)

  const wsIds = (memberships || []).map((m: any) => m.workspace_id)

  // 2. Fetch completed workspaces where user is member OR creator
  let query = adminClient
    .from('workspaces')
    .select(`
      id, 
      name, 
      updated_at,
      workspace_status,
      workspace_members (
        user_id,
        role,
        user:users (
          full_name,
          avatar_url
        )
      )
    `)

  // Construct a safe OR filter
  const conditions = [`created_by.eq.${userId}`]
  if (wsIds.length > 0) {
    // Format UUIDs for the IN filter: ("uuid1","uuid2")
    const formattedIds = wsIds.map(id => `"${id}"`).join(',')
    conditions.push(`id.in.(${formattedIds})`)
  }
  
  const { data: completedWorkspaces, error } = await query
    .or(conditions.join(','))
    .or('workspace_status.eq.completed,workspace_status.eq.Completed,workspace_status.eq.complete')
    .order('updated_at', { ascending: false })
    .limit(20)

  if (error) {
    console.error('[completed-projects] error:', error)
    return Response.json({ error: 'Failed to fetch' }, { status: 500 })
  }

  const projects = (completedWorkspaces || []).map((w: any) => {
    // Find a member who is likely the developer (not the current user)
    const developerMember = w.workspace_members?.find((m: any) => m.user_id !== userId)
      || w.workspace_members?.[0];
    
    return {
      id: w.id,
      title: w.name,
      developer_name: developerMember?.user?.full_name || 'Team Member',
      developer_avatar: developerMember?.user?.avatar_url,
      completed_at: w.updated_at
        ? new Date(w.updated_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        : 'Recently',
      rating: 5,
      status: w.workspace_status
    }
  })

  return Response.json({ projects })
}
