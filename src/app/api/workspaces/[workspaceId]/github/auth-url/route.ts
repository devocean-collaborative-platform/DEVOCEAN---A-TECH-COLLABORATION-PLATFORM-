import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/workspaces/[workspaceId]/github/auth-url
 *
 * Returns the GitHub OAuth authorization URL as JSON.
 * The frontend calls this via fetch() (not window.location.href) so Clerk
 * session cookies are included — then does window.location.href = data.url.
 * 
 * This avoids the 307 redirect caused by Supabase middleware intercepting
 * direct browser navigations to /api/* routes.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const adminClient = await createAdminClient()

    // Get the supabaseUserId to embed in the OAuth state
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return NextResponse.json({ error: 'User profile not found in database.' }, { status: 404 })
    }

    // Use the same robust join pattern as workspace page.tsx
    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('role, status')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .in('status', ['active', 'joined'])
      .maybeSingle() as any

    if (!membership) {
      return NextResponse.json(
        { error: 'You are not an active member of this workspace.' },
        { status: 403 }
      )
    }

    if (!['owner', 'admin'].includes((membership.role ?? '').toLowerCase())) {
      return NextResponse.json(
        { error: `Only owners and admins can connect GitHub. Your role is: ${membership.role}` },
        { status: 403 }
      )
    }

    const clientId = process.env.GITHUB_CLIENT_ID?.trim()
    if (!clientId) {
      return NextResponse.json(
        { error: 'GitHub integration is not configured on this server. Please contact support.' },
        { status: 500 }
      )
    }

    // Get the supabaseUserId to embed in the OAuth state
    // Moved up earlier

    const scopes = ['repo', 'read:user'].join(' ')
    const nonce = crypto.randomUUID()
    const statePayload = JSON.stringify({ workspaceId, userId: supabaseUserId, nonce })
    const state = Buffer.from(statePayload).toString('base64')

    const githubAuthUrl =
      `https://github.com/login/oauth/authorize` +
      `?client_id=${encodeURIComponent(clientId)}` +
      `&scope=${encodeURIComponent(scopes)}` +
      `&state=${encodeURIComponent(state)}`

    console.log(`[github/auth-url] Generated URL for workspace=${workspaceId}, user=${supabaseUserId}`)

    const response = NextResponse.json({ url: githubAuthUrl })
    // Set HttpOnly cookie for CSRF protection (expires in 10 minutes)
    response.cookies.set('github_oauth_nonce', nonce, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 600, // 10 minutes
    })
    return response
  } catch (err: any) {
    console.error('[github/auth-url] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
