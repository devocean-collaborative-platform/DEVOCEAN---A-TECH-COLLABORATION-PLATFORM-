// src/app/api/workspaces/[workspaceId]/github/pr-threads/[threadId]/comments/route.ts
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { verifyMembership, getRepoContext, ghHeaders } from '@/lib/github/workspaceGithub'

type Ctx = { params: Promise<{ workspaceId: string; threadId: string }> }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { workspaceId, threadId } = await params
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const userId = await getSupabaseUserId(clerkId)
  if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (!(await verifyMembership(workspaceId, userId)))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = await createAdminClient()
  const { data, error } = await supabase
    .from('pr_review_comments')
    .select(`*, author:users!pr_review_comments_author_id_fkey(full_name, avatar_url)`)
    .eq('thread_id', threadId)
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Flatten author join
  const comments = (data ?? []).map((c: any) => ({
    ...c,
    author_name: c.author?.full_name ?? null,
    author_avatar: c.author?.avatar_url ?? null,
    author: undefined,
  }))

  return NextResponse.json(comments)
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { workspaceId, threadId } = await params
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const userId = await getSupabaseUserId(clerkId)
  if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (!(await verifyMembership(workspaceId, userId)))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const body = await req.json()
  const { body: commentBody, comment_type = 'general', file_path, line_number } = body

  if (!commentBody?.trim())
    return NextResponse.json({ error: 'Comment body required' }, { status: 400 })

  const supabase = await createAdminClient()

  // 1. Save to Supabase
  const { data, error } = await supabase
    .from('pr_review_comments')
    .insert({
      thread_id: threadId,
      workspace_id: workspaceId,
      author_id: userId,
      comment_type,
      body: commentBody.trim(),
      file_path: file_path ?? null,
      line_number: line_number ?? null,
    })
    .select(`*, author:users!pr_review_comments_author_id_fkey(full_name, avatar_url)`)
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Log in audit trail
  await supabase.from('pr_approval_audit').insert({
    thread_id: threadId,
    workspace_id: workspaceId,
    reviewer_id: userId,
    action: 'commented',
    note: commentBody.trim().substring(0, 100),
  })

  // 2. Also post to the real GitHub PR so it appears on github.com
  try {
    const { data: thread } = await supabase
      .from('pr_review_threads')
      .select('pr_number')
      .eq('id', threadId)
      .single()

    if (thread?.pr_number) {
      const ctx = await getRepoContext(workspaceId)
      const authorName = data?.author?.full_name ?? 'A team member'

      // Build the comment body — prefix with author name since it posts under the workspace token
      const githubBody = `**${authorName}** (via Devocean):\n\n${commentBody.trim()}`

      await fetch(
        `https://api.github.com/repos/${ctx.owner}/${ctx.repo}/issues/${thread.pr_number}/comments`,
        {
          method: 'POST',
          headers: ghHeaders(ctx.token),
          body: JSON.stringify({ body: githubBody }),
        }
      )
    }
  } catch {
    // Non-fatal: Devocean comment was already saved. GitHub post failure doesn't break anything.
  }

  return NextResponse.json({ ...data, author_name: data.author?.full_name, author_avatar: data.author?.avatar_url })
}

