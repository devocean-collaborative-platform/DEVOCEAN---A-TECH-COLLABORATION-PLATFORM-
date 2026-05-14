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

    // 1. Resolve user and verify membership (Simplified for reliability)
    console.log(`[github/connect] Checking membership for clerkId: ${clerkId} in workspace: ${workspaceId}`)
    
    // First, get the user's Supabase ID
    const { data: userData, error: userError } = await adminClient
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !userData) {
      console.error(`[github/connect] User not found for clerkId: ${clerkId}`)
      return Response.json({ error: 'User profile not found' }, { status: 404 })
    }

    // Now check workspace membership
    const { data: membership, error: memError } = await adminClient
      .from('workspace_members')
      .select('role, status')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userData.id)
      .maybeSingle()

    console.log(`[github/connect] Membership result:`, membership)

    if (memError) {
      console.error(`[github/connect] Membership query error:`, memError)
      return Response.json({ error: 'Failed to verify membership' }, { status: 500 })
    }

    if (!membership || !['owner', 'admin'].includes(membership.role.toLowerCase())) {
      console.warn(`[github/connect] Forbidden: Role=${membership?.role}, Status=${membership?.status}`)
      return Response.json({ error: `Forbidden: Only owners/admins can manage integrations (Your role: ${membership?.role || 'none'})` }, { status: 403 })
    }

    if (membership.status !== 'active' && membership.status !== 'joined') {
      return Response.json({ error: 'Forbidden: Your workspace membership is not active' }, { status: 403 })
    }

    // 2. Prepare GitHub OAuth URL
    const clientId = process.env.GITHUB_CLIENT_ID
    if (!clientId) {
      console.error('[github/connect] GITHUB_CLIENT_ID is not configured')
      return Response.json({ error: 'GitHub integration is not configured on this server' }, { status: 500 })
    }

    const scopes = ['repo', 'read:user'].join(' ')
    
    // Encode workspaceId and userId in state to survive cross-origin cookie drops
    const statePayload = JSON.stringify({ workspaceId, userId: supabaseUserId })
    const state = Buffer.from(statePayload).toString('base64')

    // Removed redirect_uri from the URL. GitHub will automatically use the callback URL configured in the GitHub Developer Settings.
    const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${clientId}&scope=${encodeURIComponent(scopes)}&state=${encodeURIComponent(state)}`

    return NextResponse.redirect(githubAuthUrl)
  } catch (err: any) {
    console.error('[github/connect] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
