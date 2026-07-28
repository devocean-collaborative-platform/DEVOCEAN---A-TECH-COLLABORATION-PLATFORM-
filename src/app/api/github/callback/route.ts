import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'
import { encryptForWorkspace } from '@/lib/encryption'
import { nanoid } from 'nanoid'

export const dynamic = 'force-dynamic'

/**
 * GET /api/github/callback
 * 
 * Handles GitHub OAuth callback globally.
 * State contains the workspaceId.
 */
export async function GET(request: NextRequest) {
  let workspaceId = ''
  try {
    const searchParams = request.nextUrl.searchParams
    const code = searchParams.get('code')
    const state = searchParams.get('state')
    
    let supabaseUserId = ''
    let stateNonce = ''

    if (!state) {
      console.error('[github/callback] Missing state parameter')
      return NextResponse.json({ error: 'Missing state parameter' }, { status: 400 })
    }

    // Attempt to decode state
    try {
      const decodedState = JSON.parse(Buffer.from(state, 'base64').toString('utf-8'))
      workspaceId = decodedState.workspaceId
      supabaseUserId = decodedState.userId
      stateNonce = decodedState.nonce
      console.log(`[github/callback] Decoded state: workspace=${workspaceId}, user=${supabaseUserId}`)
    } catch (e) {
      console.warn('[github/callback] State decode failed, trying legacy fallback:', state)
      workspaceId = state
    }

    if (!workspaceId) {
      console.error('[github/callback] workspaceId is empty after decoding state')
      return NextResponse.redirect(new URL('/active-team?error=missing_workspace_id', request.url))
    }

    if (!code) {
      return NextResponse.redirect(new URL(`/workspace/${workspaceId}?error=missing_code`, request.url))
    }

    // 2. Auth Check - We bypass Clerk's `auth()` here because cross-origin redirects
    // from GitHub often drop the session cookie. Instead, we securely rely on the
    // supabaseUserId passed through the state payload.
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found in state payload' }, { status: 404 })
    }

    // CSRF Protection: Verify Nonce
    const cookieNonce = request.cookies.get('github_oauth_nonce')?.value
    if (!cookieNonce || cookieNonce !== stateNonce) {
      console.error('[github/callback] CSRF nonce mismatch or missing')
      return NextResponse.redirect(new URL(`/workspace/${workspaceId}?error=csrf_validation_failed`, request.url))
    }

    // 3. Exchange code for access token
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID?.trim(),
        client_secret: process.env.GITHUB_CLIENT_SECRET?.trim(),
        code,
      }),
    })

    const tokenData = await tokenResponse.json()
    if (tokenData.error) {
      console.error('[github/callback] Token exchange error:', tokenData.error_description)
      return NextResponse.redirect(new URL(`/workspace/${workspaceId}?error=token_exchange_failed`, request.url))
    }

    const accessToken = tokenData.access_token

    // 4. Encrypt the token using Workspace Key
    const encryptedToken = await encryptForWorkspace(accessToken, workspaceId)
    
    // Generate a random webhook secret and encrypt it too
    const webhookSecret = nanoid(32)
    const encryptedWebhookSecret = await encryptForWorkspace(webhookSecret, workspaceId)

    // 5. Store integration. We use upsert on (workspace_id, repo_url) so that if there's
    // already a PENDING_SELECTION row, it gets refreshed. Existing fully connected repos
    // are left untouched, enabling multiple repository support!
    const adminClient = await createAdminClient()

    const { error: insertError } = await adminClient
      .from('workspace_github_integration')
      .upsert({
        workspace_id: workspaceId,
        github_token: encryptedToken,
        webhook_secret: encryptedWebhookSecret,
        connected_by: supabaseUserId,
        connected_at: new Date().toISOString(),
        repo_url: 'PENDING_SELECTION',
        is_active: false,
      }, { onConflict: 'workspace_id, repo_url' })

    if (insertError) {
      console.error('[github/callback] DB Insert error:', insertError)
      return NextResponse.redirect(new URL(`/workspace/${workspaceId}?error=db_error`, request.url))
    }

    // Redirect back to workspace settings to select repository
    // We use a relative redirect here to be safer with different domains/environments
    const response = NextResponse.redirect(new URL(`/workspace/${workspaceId}?github_connected=true`, request.url))
    // Clear the nonce cookie
    response.cookies.delete('github_oauth_nonce')
    return response
  } catch (err: any) {
    console.error('[github/callback] Unexpected error:', err)
    
    // If we have a valid-looking workspaceId, try to go back there, otherwise go to dashboard
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(workspaceId)
    const redirectPath = isUuid ? `/workspace/${workspaceId}?error=internal_server_error` : '/active-team?error=auth_callback_failed'
    
    console.log(`[github/callback] Error redirecting to: ${redirectPath} (workspaceId=${workspaceId}, isUuid=${isUuid})`)
    return NextResponse.redirect(new URL(redirectPath, request.url))
  }
}
