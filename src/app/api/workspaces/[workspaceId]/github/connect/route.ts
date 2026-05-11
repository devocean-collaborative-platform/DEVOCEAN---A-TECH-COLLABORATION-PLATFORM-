import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/workspaces/[workspaceId]/github/connect
 * 
 * Initiates GitHub OAuth flow for a workspace.
 * Only owners/admins can connect GitHub.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // 1. Verify user is owner/admin of the workspace
    const { data: membership, error: memError } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .single()

    if (memError || !membership || !['owner', 'admin'].includes(membership.role)) {
      return Response.json({ error: 'Forbidden: Only owners/admins can manage integrations' }, { status: 403 })
    }

    // 2. Prepare GitHub OAuth URL
    const clientId = process.env.GITHUB_CLIENT_ID
    if (!clientId) {
      console.error('[github/connect] GITHUB_CLIENT_ID is not configured')
      return Response.json({ error: 'GitHub integration is not configured on this server' }, { status: 500 })
    }

    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/github/callback`
    const scopes = ['repo', 'read:user'].join(' ')
    const state = workspaceId // Use workspaceId as state to link back to the workspace

    const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scopes)}&state=${state}`

    return NextResponse.redirect(githubAuthUrl)
  } catch (err: any) {
    console.error('[github/connect] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
