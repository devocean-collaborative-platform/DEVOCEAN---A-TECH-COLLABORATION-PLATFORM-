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
    const state = searchParams.get('state') // This is our workspaceId

    if (!state) {
      return NextResponse.json({ error: 'Missing state parameter' }, { status: 400 })
    }
    workspaceId = state

    if (!code) {
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/workspace/${workspaceId}?error=missing_code`)
    }

    // 2. Auth Check
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    // 3. Exchange code for access token
    const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
      }),
    })

    const tokenData = await tokenResponse.json()
    if (tokenData.error) {
      console.error('[github/callback] Token exchange error:', tokenData.error_description)
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/workspace/${workspaceId}?error=token_exchange_failed`)
    }

    const accessToken = tokenData.access_token

    // 4. Encrypt the token using Workspace Key
    const encryptedToken = await encryptForWorkspace(accessToken, workspaceId)
    
    // Generate a random webhook secret and encrypt it too
    const webhookSecret = nanoid(32)
    const encryptedWebhookSecret = await encryptForWorkspace(webhookSecret, workspaceId)

    // 5. Store integration — delete any existing row first to avoid stale data,
    // then insert fresh. The unique constraint is on (workspace_id, repo_url)
    // so we can't upsert cleanly on workspace_id alone.
    const adminClient = await createAdminClient()

    // Delete any old integration for this workspace (clean slate)
    await adminClient
      .from('workspace_github_integration')
      .delete()
      .eq('workspace_id', workspaceId)

    const { error: insertError } = await adminClient
      .from('workspace_github_integration')
      .insert({
        workspace_id: workspaceId,
        github_token: encryptedToken,
        webhook_secret: encryptedWebhookSecret,
        connected_by: supabaseUserId,
        connected_at: new Date().toISOString(),
        repo_url: 'PENDING_SELECTION',
        is_active: false,
      })

    if (insertError) {
      console.error('[github/callback] DB Insert error:', insertError)
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/workspace/${workspaceId}?error=db_error`)
    }

    // Redirect back to workspace settings to select repository
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/workspace/${workspaceId}?github_connected=true`)
  } catch (err: any) {
    console.error('[github/callback] Unexpected error:', err)
    const redirectUrl = workspaceId 
      ? `${process.env.NEXT_PUBLIC_APP_URL}/workspace/${workspaceId}?error=internal_server_error`
      : `${process.env.NEXT_PUBLIC_APP_URL}/active-team?error=internal_server_error`
    return NextResponse.redirect(redirectUrl)
  }
}
