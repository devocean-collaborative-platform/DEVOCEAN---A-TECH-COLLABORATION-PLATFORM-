import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/workspaces/[workspaceId]/github/commit/[sha]
 *
 * Fetches full details for a single commit: files changed, stats, diff.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; sha: string }> }
) {
  try {
    const { workspaceId, sha } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // 1. Verify membership
    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .single()

    if (!membership) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // 2. Find the repo URL
    let repoUrl: string | null = null

    const { data: integration } = await adminClient
      .from('workspace_github_integration')
      .select('repo_url')
      .eq('workspace_id', workspaceId)
      .order('connected_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (integration?.repo_url && integration.repo_url !== 'PENDING_SELECTION') {
      repoUrl = integration.repo_url
    } else {
      const { data: workspace } = await adminClient
        .from('workspaces')
        .select('github_repo_url')
        .eq('id', workspaceId)
        .single()
      repoUrl = workspace?.github_repo_url ?? null
    }

    if (!repoUrl) {
      return NextResponse.json({ error: 'No GitHub repository connected', code: 'not_connected' }, { status: 404 })
    }

    const match = repoUrl.match(/github\.com\/([^/]+)\/([^/\s?#]+)/)
    if (!match) {
      return NextResponse.json({ error: 'Invalid repository URL' }, { status: 400 })
    }

    const owner = match[1]
    const repo = match[2].replace(/\.git$/, '')

    // 3. Fetch commit detail from GitHub
    const githubToken = process.env.GITHUB_TOKEN
    const headers: HeadersInit = {
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'DEVOCEAN-Platform',
      ...(githubToken ? { Authorization: `token ${githubToken}` } : {}),
    }

    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits/${sha}`, { headers })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      return NextResponse.json({ error: (err as any).message || 'GitHub API error' }, { status: res.status })
    }

    const data = await res.json()

    // Shape the response cleanly
    const commitDetail = {
      sha: data.sha,
      short_sha: data.sha?.substring(0, 7),
      message: data.commit?.message ?? '',
      author: data.commit?.author?.name ?? data.author?.login ?? 'unknown',
      author_avatar_url: data.author?.avatar_url ?? '',
      author_github_url: data.author?.html_url ?? '',
      committed_at: data.commit?.author?.date ?? '',
      github_url: data.html_url,
      repo_name: `${owner}/${repo}`,
      stats: {
        total: data.stats?.total ?? 0,
        additions: data.stats?.additions ?? 0,
        deletions: data.stats?.deletions ?? 0,
      },
      files: (data.files ?? []).map((f: any) => ({
        filename: f.filename,
        status: f.status, // added, removed, modified, renamed
        additions: f.additions,
        deletions: f.deletions,
        changes: f.changes,
        patch: f.patch ?? null, // raw diff
        blob_url: f.blob_url,
        raw_url: f.raw_url,
      })),
    }

    return NextResponse.json(commitDetail)
  } catch (err: any) {
    console.error('[github/commit/detail] Error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
