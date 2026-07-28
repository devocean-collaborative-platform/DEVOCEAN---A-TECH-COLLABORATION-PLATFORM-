// src/app/api/workspaces/[workspaceId]/github/pr-threads/[threadId]/review/route.ts
// POST — approve or request changes on a PR (writes to DB + pushes to GitHub)
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { verifyMembership, getRepoContext, ghHeaders } from '@/lib/github/workspaceGithub'

type Ctx = { params: Promise<{ workspaceId: string; threadId: string }> }

export async function POST(req: NextRequest, { params }: Ctx) {
  const { workspaceId, threadId } = await params
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const userId = await getSupabaseUserId(clerkId)
  if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (!(await verifyMembership(workspaceId, userId)))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { action, note } = await req.json() as { action: 'approved' | 'changes_requested'; note?: string }
  if (!['approved', 'changes_requested'].includes(action))
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })

  const supabase = await createAdminClient()

  // Fetch thread for PR number and current counts
  const { data: thread } = await supabase
    .from('pr_review_threads')
    .select('pr_number, status, approvals_count, changes_requested_count')
    .eq('id', threadId)
    .single()

  if (!thread) return NextResponse.json({ error: 'Thread not found' }, { status: 404 })
  if (thread.status === 'merged' || thread.status === 'closed')
    return NextResponse.json({ error: 'PR is already closed' }, { status: 409 })

  // Check user's previous review to prevent double-counting or handle switching states
  const { data: prevReview } = await supabase
    .from('pr_approval_audit')
    .select('action')
    .eq('thread_id', threadId)
    .eq('reviewer_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const prevAction = prevReview?.action

  // Push review to GitHub (best-effort)
  let githubReviewId: string | null = null
  try {
    const ctx = await getRepoContext(workspaceId)
    const ghAction = action === 'approved' ? 'APPROVE' : 'REQUEST_CHANGES'
    const ghRes = await fetch(
      `https://api.github.com/repos/${ctx.owner}/${ctx.repo}/pulls/${thread.pr_number}/reviews`,
      { method: 'POST', headers: ghHeaders(ctx.token), body: JSON.stringify({ event: ghAction, body: note ?? '' }) }
    )
    if (ghRes.ok) {
      const reviewData = await ghRes.json()
      githubReviewId = String(reviewData.id)
    }
  } catch { /* non-fatal */ }

  // Calculate new counts based on previous state
  let newApprovals = thread.approvals_count || 0
  let newChangesRequested = thread.changes_requested_count || 0

  if (action === 'approved' && prevAction !== 'approved') {
    newApprovals += 1
    if (prevAction === 'changes_requested') newChangesRequested = Math.max(0, newChangesRequested - 1)
  } else if (action === 'changes_requested' && prevAction !== 'changes_requested') {
    newChangesRequested += 1
    if (prevAction === 'approved') newApprovals = Math.max(0, newApprovals - 1)
  }

  const newStatus = action === 'approved' ? 'approved' : 'changes_requested'

  await supabase
    .from('pr_review_threads')
    .update({ 
      status: newStatus, 
      approvals_count: newApprovals,
      changes_requested_count: newChangesRequested
    })
    .eq('id', threadId)

  // Write audit entry
  await supabase.from('pr_approval_audit').insert({
    thread_id: threadId,
    workspace_id: workspaceId,
    reviewer_id: userId,
    action,
    github_review_id: githubReviewId,
    note: note ?? null,
  })

  // Write comment for visibility in thread
  await supabase.from('pr_review_comments').insert({
    thread_id: threadId,
    workspace_id: workspaceId,
    author_id: userId,
    comment_type: action === 'approved' ? 'approval' : 'change_request',
    body: note ?? (action === 'approved' ? 'Approved this PR.' : 'Requested changes.'),
  })

  return NextResponse.json({ success: true, action })
}
