import { createAdminClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { decryptForWorkspace } from '@/lib/encryption'

export const dynamic = 'force-dynamic'

/**
 * POST /api/webhooks/github/[workspaceId]/[integrationId]
 * 
 * Secure GitHub Webhook receiver.
 * Verifies signature using workspace-encrypted secret.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string, integrationId: string }> }
) {
  try {
    const { workspaceId, integrationId } = await params
    const body = await req.text()
    const adminClient = await createAdminClient()

    // 1. Fetch integration to get encrypted secret
    const { data: integration, error: intError } = await adminClient
      .from('workspace_github_integration')
      .select('*')
      .eq('integration_id', integrationId)
      .eq('workspace_id', workspaceId)
      .single()

    if (intError || !integration) {
      console.error('[github/webhook] Integration not found:', integrationId)
      return NextResponse.json({ error: 'Integration not found' }, { status: 404 })
    }

    // 2. Decrypt webhook secret
    const secret = await decryptForWorkspace(integration.webhook_secret, workspaceId)
    if (!secret) {
      console.error('[github/webhook] Failed to decrypt webhook secret')
      return NextResponse.json({ error: 'Decryption failed' }, { status: 500 })
    }

    // 3. Verify signature
    const signature = req.headers.get('x-hub-signature-256')
    if (!signature) return NextResponse.json({ error: 'Missing signature' }, { status: 401 })

    const expectedSig = 'sha256=' + createHmac('sha256', secret).update(body).digest('hex')
    try {
      if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
        return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
      }
    } catch {
      return NextResponse.json({ error: 'Signature verification error' }, { status: 401 })
    }

    // 4. Process event
    const event = req.headers.get('x-github-event')
    const payload = JSON.parse(body)

    // Log the raw event (encrypted)
    // We encrypt the whole payload for storage to maintain workspace privacy
    // await adminClient.from('github_webhook_events').insert({
    //   integration_id: integrationId,
    //   workspace_id: workspaceId,
    //   event_type: event,
    //   payload: payload // Table expects JSONB, should we encrypt it? Schema says JSONB.
    // })

    switch (event) {
      case 'pull_request':
        await handlePullRequest(payload, workspaceId, integrationId)
        break
      case 'push':
        await handlePush(payload, workspaceId, integrationId)
        break
      case 'pull_request_review':
        await handleReview(payload, workspaceId, integrationId)
        break
      default:
        console.log(`[github/webhook] Unhandled event: ${event}`)
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[github/webhook] Error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

async function handlePullRequest(payload: any, workspaceId: string, integrationId: string) {
  const adminClient = await createAdminClient()
  const pr = payload.pull_request
  const action = payload.action // opened, closed, synchronized, etc.

  // Map GitHub PR state to our schema
  // status: draft, open, merged, closed
  let status = pr.state // open, closed
  if (pr.merged) status = 'merged'
  if (pr.draft) status = 'draft'

  await adminClient.from('github_pull_requests').upsert({
    integration_id: integrationId,
    workspace_id: workspaceId,
    pr_number: pr.number,
    title: pr.title,
    description: pr.body, // In a real app, we might want to encrypt this
    author: pr.user.login,
    author_avatar_url: pr.user.avatar_url,
    branch_name: pr.head.ref,
    base_branch: pr.base.ref,
    status: status,
    state: pr.state,
    github_url: pr.html_url,
    github_created_at: pr.created_at,
    github_updated_at: pr.updated_at,
    merged_at: pr.merged_at,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'integration_id, pr_number' })
}

async function handlePush(payload: any, workspaceId: string, integrationId: string) {
  const adminClient = await createAdminClient()
  const commits = payload.commits || []

  for (const commit of commits) {
    await adminClient.from('github_commits').upsert({
      integration_id: integrationId,
      workspace_id: workspaceId,
      commit_sha: commit.id,
      author: commit.author.name,
      message: commit.message,
      branch: payload.ref.replace('refs/heads/', ''),
      github_url: commit.url,
      created_at: commit.timestamp,
    }, { onConflict: 'workspace_id, commit_sha' })
  }
}

async function handleReview(payload: any, workspaceId: string, integrationId: string) {
  // Logic to update PR status or notify reviewers
}
