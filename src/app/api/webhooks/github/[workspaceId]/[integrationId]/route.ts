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
      case 'issues':
        await handleIssue(payload, workspaceId)
        break
      case 'issue_comment':
        await handleIssueComment(payload, workspaceId)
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

  let status = pr.state // open, closed
  if (pr.merged) status = 'merged'
  if (pr.draft) status = 'draft'

  // Existing table — unchanged
  await adminClient.from('github_pull_requests').upsert({
    integration_id: integrationId,
    workspace_id: workspaceId,
    pr_number: pr.number,
    title: pr.title,
    description: pr.body,
    author: pr.user.login,
    author_avatar_url: pr.user.avatar_url,
    branch_name: pr.head.ref,
    base_branch: pr.base.ref,
    status,
    state: pr.state,
    github_url: pr.html_url,
    github_created_at: pr.created_at,
    github_updated_at: pr.updated_at,
    merged_at: pr.merged_at,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'integration_id, pr_number' })

  // NEW: also sync into pr_review_threads for the Git Control Deck
  const threadStatus = pr.merged_at ? 'merged' : pr.state === 'closed' ? 'closed' : 'open'

  // Try to resolve author to workspace user
  let authorUserId: string | null = null
  const { data: ghMember } = await adminClient
    .from('workspace_github_members')
    .select('user_id')
    .eq('workspace_id', workspaceId)
    .eq('github_username', pr.user.login)
    .maybeSingle()
  authorUserId = ghMember?.user_id ?? null

  await adminClient.from('pr_review_threads').upsert({
    workspace_id: workspaceId,
    integration_id: integrationId,
    pr_number: pr.number,
    pr_title: pr.title,
    pr_body: pr.body ?? null,
    author_github: pr.user.login,
    author_user_id: authorUserId,
    branch_name: pr.head.ref,
    base_branch: pr.base.ref,
    github_url: pr.html_url,
    status: threadStatus,
    merged_at: pr.merged_at ?? null,
    github_created_at: pr.created_at,
    github_updated_at: pr.updated_at,
  }, { onConflict: 'workspace_id,pr_number' })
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

async function handleReview(payload: any, workspaceId: string, _integrationId: string) {
  const adminClient = await createAdminClient()
  const review = payload.review
  const pr = payload.pull_request
  const ghAction = review.state?.toLowerCase() // 'approved', 'changes_requested', 'commented'

  if (!ghAction || ghAction === 'dismissed') return

  // Map action
  const auditAction = ghAction === 'approved' ? 'approved'
    : ghAction === 'changes_requested' ? 'changes_requested'
    : 'commented'

  // Resolve reviewer GitHub username → workspace user
  const reviewerGithub = review.user?.login
  let reviewerId: string | null = null
  if (reviewerGithub) {
    const { data: ghMember } = await adminClient
      .from('workspace_github_members')
      .select('user_id')
      .eq('workspace_id', workspaceId)
      .eq('github_username', reviewerGithub)
      .maybeSingle()
    reviewerId = ghMember?.user_id ?? null
  }

  // Find the thread
  const { data: thread } = await adminClient
    .from('pr_review_threads')
    .select('id, approvals_count, changes_requested_count')
    .eq('workspace_id', workspaceId)
    .eq('pr_number', pr.number)
    .maybeSingle()

  if (!thread) return

  // Update thread status + counts
  if (auditAction !== 'commented') {
    const newStatus = auditAction === 'approved' ? 'approved' : 'changes_requested'
    const countField = auditAction === 'approved' ? 'approvals_count' : 'changes_requested_count'
    await adminClient
      .from('pr_review_threads')
      .update({ status: newStatus, [countField]: (thread as any)[countField] + 1 })
      .eq('id', thread.id)
  }

  // Write audit entry (only if we can identify the reviewer)
  if (reviewerId) {
    await adminClient.from('pr_approval_audit').insert({
      thread_id: thread.id,
      workspace_id: workspaceId,
      reviewer_id: reviewerId,
      action: auditAction,
      github_review_id: String(review.id),
      note: review.body ?? null,
    })
  }
}

async function handleIssue(payload: any, workspaceId: string) {
  const adminClient = await createAdminClient()
  const issue = payload.issue
  const action = payload.action

  if (!issue || issue.pull_request) return // Ignore PRs, they are handled separately

  let status = 'todo'
  if (issue.state === 'closed') status = 'done'
  else if (action === 'opened' || action === 'reopened') status = 'todo'

  // Resolve author to workspace user
  let authorUserId: string | null = null
  if (issue.user?.login) {
    const { data: ghMember } = await adminClient
      .from('workspace_github_members')
      .select('user_id')
      .eq('workspace_id', workspaceId)
      .eq('github_username', issue.user.login)
      .maybeSingle()
    authorUserId = ghMember?.user_id ?? null
  }

  // Find if task already exists
  const { data: existingTask } = await adminClient
    .from('workspace_tasks')
    .select('task_id')
    .eq('workspace_id', workspaceId)
    .eq('github_issue_number', issue.number)
    .maybeSingle()

  if (existingTask) {
    // Update existing task
    await adminClient
      .from('workspace_tasks')
      .update({
        title: issue.title,
        status,
        github_issue_url: issue.html_url
      })
      .eq('task_id', existingTask.task_id)
  } else if (action === 'opened' || action === 'reopened') {
    // Determine order index
    const { data: lastTask } = await adminClient
      .from('workspace_tasks')
      .select('order_index')
      .eq('workspace_id', workspaceId)
      .eq('status', status)
      .order('order_index', { ascending: false })
      .limit(1)
      .maybeSingle()
      
    const orderIndex = (lastTask?.order_index ?? -1) + 1

    // Create new task
    await adminClient
      .from('workspace_tasks')
      .insert({
        workspace_id: workspaceId,
        title: issue.title,
        status,
        priority: 'medium', // Default, we could map labels
        created_by: authorUserId,
        order_index: orderIndex,
        github_issue_number: issue.number,
        github_issue_id: issue.id,
        github_issue_url: issue.html_url,
        is_github_sync: true
      })
  }
}

async function handleIssueComment(payload: any, workspaceId: string) {
  const adminClient = await createAdminClient()
  const issue = payload.issue
  const comment = payload.comment
  const action = payload.action

  if (!issue || issue.pull_request) return
  if (action !== 'created' && action !== 'deleted') return

  // Find corresponding task
  const { data: task } = await adminClient
    .from('workspace_tasks')
    .select('task_id')
    .eq('workspace_id', workspaceId)
    .eq('github_issue_number', issue.number)
    .maybeSingle()

  if (!task) return

  if (action === 'deleted') {
    await adminClient
      .from('task_comments')
      .update({ is_deleted: true })
      .eq('github_comment_id', comment.id)
    return
  }

  if (action === 'created') {
    // Check if already exists
    const { data: existingComment } = await adminClient
      .from('task_comments')
      .select('comment_id')
      .eq('github_comment_id', comment.id)
      .maybeSingle()

    if (!existingComment) {
      let authorUserId: string | null = null
      if (comment.user?.login) {
        const { data: ghMember } = await adminClient
          .from('workspace_github_members')
          .select('user_id')
          .eq('workspace_id', workspaceId)
          .eq('github_username', comment.user.login)
          .maybeSingle()
        authorUserId = ghMember?.user_id ?? null
      }

      await adminClient
        .from('task_comments')
        .insert({
          task_id: task.task_id,
          workspace_id: workspaceId,
          user_id: authorUserId,
          comment: comment.body, // GitHub comments are public; stored as plain text from webhook
          github_comment_id: comment.id
        })
    }
  }
}
