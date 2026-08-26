import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'
import { encryptForWorkspace } from '@/lib/encryption'
import { nanoid } from 'nanoid'

export const dynamic = 'force-dynamic'

/**
 * GET /api/workspaces/[workspaceId]/github/callback
 * 
 * Handles GitHub OAuth callback.
 * 1. Exchanges code for token
 * 2. Encrypts token using workspace key
 * 3. Stores integration
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  let workspaceId = ''
  try {
    const resolvedParams = await params
    workspaceId = resolvedParams.workspaceId
    const searchParams = request.nextUrl.searchParams
    const code = searchParams.get('code')
    const state = searchParams.get('state')

    // 1. Verify state matches workspaceId
    if (state !== workspaceId) {
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/active-team/${workspaceId}?github_error=invalid_state`)
    }

    if (!code) {
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/active-team/${workspaceId}?github_error=missing_code`)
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
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/active-team/${workspaceId}?github_error=token_exchange_failed`)
    }

    const accessToken = tokenData.access_token

    // 4. Encrypt the token using Workspace Key
    // Note: encryptForWorkspace handles PBKDF2 derivation using workspaceId + salt
    const encryptedToken = await encryptForWorkspace(accessToken, workspaceId)
    
    // Generate a random webhook secret and encrypt it too
    const webhookSecret = nanoid(32)
    const encryptedWebhookSecret = await encryptForWorkspace(webhookSecret, workspaceId)

    // 5. Store integration (Partial update - we need the repo_url to finish)
    // For now, we'll store it but the user needs to select a repository in the UI.
    // Or we redirect to a selection page.
    
    const adminClient = await createAdminClient()
    
    // We update the workspaces table or the new workspace_github_integration table
    // Let's use the new table
    const { error: insertError } = await adminClient
      .from('workspace_github_integration')
      .upsert({
        workspace_id: workspaceId,
        github_token: encryptedToken,
        webhook_secret: encryptedWebhookSecret,
        connected_by: supabaseUserId,
        connected_at: new Date().toISOString(),
        repo_url: 'PENDING_SELECTION', // Placeholder until user selects repo
        is_active: false, // Inactive until repo is selected
      }, { onConflict: 'workspace_id, repo_url' })

    if (insertError) {
      console.error('[github/callback] DB Insert error:', insertError)
      return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/active-team/${workspaceId}?github_error=db_error`)
    }

    // Redirect back to workspace settings to select repository
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/active-team/${workspaceId}?github_connected=true`)
  } catch (err: any) {
    console.error('[github/callback] Unexpected error:', err)
    return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/active-team/${workspaceId}?github_error=internal_server_error`)
  }
}
