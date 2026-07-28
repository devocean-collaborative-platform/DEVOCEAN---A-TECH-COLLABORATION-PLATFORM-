// src/app/api/workspaces/[workspaceId]/github/pr-threads/route.ts
// GET — fetch all pr_review_threads for a workspace (synced from GitHub API on demand)
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { getRepoContext, verifyMembership, ghHeaders } from '@/lib/github/workspaceGithub'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const userId = await getSupabaseUserId(clerkId)
    if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    if (!(await verifyMembership(workspaceId, userId)))
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const supabase = await createAdminClient()

    const searchParams = _req.nextUrl.searchParams
    const requestedRepo = searchParams.get('repo')

    // Pull from our DB (populated by webhook). If empty, sync from GitHub live.
    let query = supabase
      .from('pr_review_threads')
      .select(`
        *,
        merged_by_user:users!pr_review_threads_merged_by_fkey(full_name)
      `)
      .eq('workspace_id', workspaceId)
      
    if (requestedRepo) {
      query = query.like('github_url', `${requestedRepo}%`)
    }

    const { data: threads } = await query
      .order('updated_at', { ascending: false })
      .limit(30)

    if (threads && threads.length > 0) {
      return NextResponse.json(threads)
    }

    // Fallback: live sync from GitHub if DB is empty (first load)
    const ctx = await getRepoContext(workspaceId, requestedRepo ?? undefined)
    const res = await fetch(
      `https://api.github.com/repos/${ctx.owner}/${ctx.repo}/pulls?state=all&per_page=20&sort=updated`,
      { headers: ghHeaders(ctx.token) }
    )
    if (!res.ok) return NextResponse.json([], { status: 200 })

    const prs: any[] = await res.json()

    // Upsert into pr_review_threads
    const rows = prs.map(pr => ({
      workspace_id: workspaceId,
      pr_number: pr.number,
      pr_title: pr.title,
      pr_body: pr.body ?? null,
      author_github: pr.user?.login ?? 'unknown',
      branch_name: pr.head?.ref ?? null,
      base_branch: pr.base?.ref ?? 'main',
      github_url: pr.html_url,
      status: pr.merged_at ? 'merged' : pr.state === 'closed' ? 'closed' : 'open',
      merge_method: 'merge',
      merged_at: pr.merged_at ?? null,
      github_created_at: pr.created_at,
      github_updated_at: pr.updated_at,
    }))

    const { data: upserted } = await supabase
      .from('pr_review_threads')
      .upsert(rows, { onConflict: 'workspace_id,pr_number' })
      .select()

    return NextResponse.json(upserted ?? [])
  } catch (err: any) {
    if (typeof err === 'string') return NextResponse.json({ error: err, code: 'not_connected' }, { status: 404 })
    console.error('[pr-threads GET]', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
