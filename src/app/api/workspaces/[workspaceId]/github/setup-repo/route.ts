import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'
import { decryptForWorkspace } from '@/lib/encryption'

export const dynamic = 'force-dynamic'

/**
 * POST /api/workspaces/[workspaceId]/github/setup-repo
 * 
 * Automatically configures a GitHub repository for the workspace.
 * 1. Validates the repo URL.
 * 2. Fetches and decrypts the GitHub token.
 * 3. Creates a webhook on the repository.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const { repoUrl } = await request.json()

    if (!repoUrl) return Response.json({ error: 'Repo URL is required' }, { status: 400 })

    // 1. Auth Check
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })
    const adminClient = await createAdminClient()

    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (!membership || !['owner', 'admin'].includes(membership.role?.toLowerCase())) {
      return Response.json({ error: 'Only owners and admins can link repositories.' }, { status: 403 })
    }

    // 2. Find a usable GitHub token for this workspace.
    // Priority: PENDING_SELECTION (freshest OAuth) → any active integration (allows adding more repos)
    let integration: any = null

    // First try: find a pending connection (just came back from OAuth)
    const { data: pendingIntegration } = await adminClient
      .from('workspace_github_integration')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('repo_url', 'PENDING_SELECTION')
      .eq('connected_by', supabaseUserId)
      .order('connected_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (pendingIntegration) {
      integration = pendingIntegration
    } else {
      // Fallback: use any active integration for this workspace (adding a second repo)
      const { data: activeIntegration } = await adminClient
        .from('workspace_github_integration')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('is_active', true)
        .order('connected_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (activeIntegration) {
        integration = activeIntegration
      }
    }

    if (!integration) {
      return Response.json(
        { error: 'No GitHub authorization found for this workspace. Please click "Authorize New Repo" first to connect GitHub.' },
        { status: 404 }
      )
    }

    // Check if this exact repo is already linked
    const { data: existingRepo } = await adminClient
      .from('workspace_github_integration')
      .select('integration_id')
      .eq('workspace_id', workspaceId)
      .eq('repo_url', repoUrl)
      .maybeSingle()

    if (existingRepo) {
      return Response.json({ error: 'This repository is already linked to this workspace.' }, { status: 409 })
    }

    // 3. Extract Owner/Repo from URL
    // Format: https://github.com/owner/repo
    const match = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/)
    if (!match) return Response.json({ error: 'Invalid GitHub repository URL' }, { status: 400 })
    
    const owner = match[1]
    const repo = match[2].replace(/\.git$/, '') // Remove .git if present

    // 4. Decrypt Token & Webhook Secret
    const token = await decryptForWorkspace(integration.github_token, workspaceId)
    const webhookSecret = await decryptForWorkspace(integration.webhook_secret, workspaceId)

    if (!token || !webhookSecret) {
      return Response.json({ error: 'Failed to retrieve secure keys' }, { status: 500 })
    }

    // 5. Create Webhook on GitHub
    const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/github/${workspaceId}/${integration.integration_id}`
    
    const githubRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/hooks`, {
      method: 'POST',
      headers: {
        'Authorization': `token ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'web',
        active: true,
        events: ['push', 'pull_request', 'pull_request_review', 'issues', 'issue_comment'],
        config: {
          url: webhookUrl,
          content_type: 'json',
          secret: webhookSecret,
          insecure_ssl: '0'
        }
      })
    })

    const githubData = await githubRes.json()

    if (!githubRes.ok) {
      console.error('[github/setup] GitHub API error:', githubData)
      // If hook already exists, it might return 422. We can ignore that or handle it.
      if (githubRes.status !== 422) {
        return Response.json({ error: githubData.message || 'Failed to create webhook on GitHub' }, { status: githubRes.status })
      }
    }

    // 6. Write integration to DB
    // - If using a PENDING_SELECTION row: update it with the real repo URL
    // - If reusing an existing active row to add more repos: insert a new row
    if (integration.repo_url === 'PENDING_SELECTION') {
      const { error: updateError } = await adminClient
        .from('workspace_github_integration')
        .update({
          repo_url: repoUrl,
          is_active: true,
          github_repo_id: githubData.id?.toString() || null,
        })
        .eq('integration_id', integration.integration_id)

      if (updateError) {
        console.error('[github/setup] DB update error:', updateError)
        return Response.json({ error: 'Failed to update workspace record' }, { status: 500 })
      }
    } else {
      // Reusing an existing token — insert a brand new row for this repo
      const { error: insertError } = await adminClient
        .from('workspace_github_integration')
        .insert({
          workspace_id: workspaceId,
          github_token: integration.github_token, // reuse the encrypted token
          webhook_secret: integration.webhook_secret,
          connected_by: supabaseUserId,
          connected_at: new Date().toISOString(),
          repo_url: repoUrl,
          is_active: true,
          github_repo_id: githubData.id?.toString() || null,
        })

      if (insertError) {
        console.error('[github/setup] DB insert error:', insertError)
        return Response.json({ error: 'Failed to create workspace record' }, { status: 500 })
      }
    }

    // 7. Update workspace record itself (for legacy compatibility)
    await adminClient
      .from('workspaces')
      .update({ github_repo_url: repoUrl })
      .eq('id', workspaceId)

    return Response.json({ success: true, message: 'Repository linked and webhook configured!' })
  } catch (err: any) {
    console.error('[github/setup] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
