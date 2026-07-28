// src/app/api/workspaces/[workspaceId]/github/pr-threads/[threadId]/merge/route.ts
// POST — merge PR into production (admin/owner only)
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { verifyAdminRole, getRepoContext, ghHeaders } from '@/lib/github/workspaceGithub'

type Ctx = { params: Promise<{ workspaceId: string; threadId: string }> }

export async function POST(req: NextRequest, { params }: Ctx) {
  const { workspaceId, threadId } = await params
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const userId = await getSupabaseUserId(clerkId)
  if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // SECURITY: Only admins/owners can merge
  if (!(await verifyAdminRole(workspaceId, userId)))
    return NextResponse.json({ error: 'Only admins and owners can merge PRs' }, { status: 403 })

  const { pr_number, merge_method = 'squash' } = await req.json()
  if (!pr_number) return NextResponse.json({ error: 'pr_number required' }, { status: 400 })

  const supabase = await createAdminClient()
  const { data: thread } = await supabase
    .from('pr_review_threads')
    .select('status, approvals_count, pr_title')
    .eq('id', threadId)
    .single()

  if (!thread) return NextResponse.json({ error: 'Thread not found' }, { status: 404 })
  if (thread.status === 'merged') return NextResponse.json({ error: 'Already merged' }, { status: 409 })

  // Push merge to GitHub
  const ctx = await getRepoContext(workspaceId)
  const ghRes = await fetch(
    `https://api.github.com/repos/${ctx.owner}/${ctx.repo}/pulls/${pr_number}/merge`,
    {
      method: 'PUT',
      headers: ghHeaders(ctx.token),
      body: JSON.stringify({
        commit_title: `${thread.pr_title} (#${pr_number})`,
        merge_method,
      }),
    }
  )

  if (!ghRes.ok) {
    const errData = await ghRes.json().catch(() => ({}))
    return NextResponse.json({ error: (errData as any).message ?? 'GitHub merge failed' }, { status: ghRes.status })
  }

  const mergedAt = new Date().toISOString()

  // Update thread in DB
  await supabase
    .from('pr_review_threads')
    .update({ status: 'merged', merged_at: mergedAt, merged_by: userId, merge_method })
    .eq('id', threadId)

  // Audit log
  await supabase.from('pr_approval_audit').insert({
    thread_id: threadId,
    workspace_id: workspaceId,
    reviewer_id: userId,
    action: 'merged',
    note: `Merged via ${merge_method}`,
  })

  // Update contributor stats for the PR author
  const { data: authorThread } = await supabase
    .from('pr_review_threads')
    .select('author_user_id')
    .eq('id', threadId)
    .single()

  if (authorThread?.author_user_id) {
    try {
      await supabase.rpc('increment_contributor_stat', {
        p_workspace_id: workspaceId,
        p_user_id: authorThread.author_user_id,
        p_column: 'prs_merged',
      })
    } catch { /* non-fatal if RPC doesn't exist yet */ }
  }

  try {
    await supabase.rpc('increment_contributor_stat', {
      p_workspace_id: workspaceId,
      p_user_id: userId,
      p_column: 'approvals_given',
    })
  } catch { /* non-fatal */ }

  return NextResponse.json({ success: true, merged_at: mergedAt })
}
