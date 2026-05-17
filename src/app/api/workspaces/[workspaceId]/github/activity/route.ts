import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/workspaces/[workspaceId]/github/activity
 *
 * Returns GitHub PRs and commits for the workspace.
 * Strategy:
 *  1. Check if a repo URL is saved (either in workspace_github_integration or workspaces table).
 *  2. Fetch live data directly from GitHub API using server GITHUB_TOKEN.
 *  3. Fall back to DB-stored webhook data if live fetch fails.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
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
    const searchParams = request.nextUrl.searchParams
    const requestedRepo = searchParams.get('repo')
    
    let repoUrl: string | null = null
    let integrationId: string | null = null

    // Fetch all connected repos first to validate and show options
    const { data: allIntegrations } = await adminClient
      .from('workspace_github_integration')
      .select('integration_id, repo_url, is_active, connected_at')
      .eq('workspace_id', workspaceId)
      .not('repo_url', 'eq', 'PENDING_SELECTION')
      .not('repo_url', 'is', null)
      .order('connected_at', { ascending: false })

    const allRepos = (allIntegrations ?? []).map(i => i.repo_url).filter(Boolean) as string[]

    if (requestedRepo && allRepos.includes(requestedRepo)) {
      repoUrl = requestedRepo
      const matched = allIntegrations?.find(i => i.repo_url === requestedRepo)
      integrationId = matched?.integration_id ?? null
    } else if (allIntegrations && allIntegrations.length > 0) {
      repoUrl = allIntegrations[0].repo_url
      integrationId = allIntegrations[0].integration_id
    } else {
      // Final fallback: check the workspace table directly
      const { data: workspace } = await adminClient
        .from('workspaces')
        .select('github_repo_url')
        .eq('id', workspaceId)
        .single()
      repoUrl = workspace?.github_repo_url ?? null
    }

    if (!repoUrl) {
      return NextResponse.json(
        { error: 'No GitHub repository connected', code: 'not_connected' },
        { status: 404 }
      )
    }

    // 3. Parse owner/repo from URL
    const match = repoUrl.match(/github\.com\/([^/]+)\/([^/\s?#]+)/)
    if (!match) {
      return NextResponse.json({ error: 'Invalid repository URL stored', code: 'not_connected' }, { status: 400 })
    }
    const owner = match[1]
    const repo = match[2].replace(/\.git$/, '')

    // 4. Fetch LIVE data from GitHub REST API
    const githubToken = process.env.GITHUB_TOKEN
    const headers: HeadersInit = {
      Accept: 'application/vnd.github.v3+json',
      'User-Agent': 'DEVOCEAN-Platform',
      ...(githubToken ? { Authorization: `token ${githubToken}` } : {}),
    }

    const [prsRes, commitsRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${owner}/${repo}/pulls?state=all&per_page=20&sort=updated`, { headers }),
      fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=20`, { headers }),
    ])

    // If GitHub API succeeds, return live data
    if (prsRes.ok && commitsRes.ok) {
      const [githubPrs, githubCommits] = await Promise.all([
        prsRes.json(),
        commitsRes.json(),
      ])

      // Normalise GitHub API shape to match our component's expected shape
      const pull_requests = githubPrs.map((pr: any) => ({
        pr_id: String(pr.id),
        pr_number: pr.number,
        title: pr.title,
        description: pr.body,
        author: pr.user?.login ?? 'unknown',
        author_avatar_url: pr.user?.avatar_url ?? '',
        branch_name: pr.head?.ref ?? '',
        base_branch: pr.base?.ref ?? '',
        status: pr.merged_at ? 'merged' : pr.draft ? 'draft' : pr.state,
        state: pr.state,
        github_url: pr.html_url,
        github_created_at: pr.created_at,
        github_updated_at: pr.updated_at,
        merged_at: pr.merged_at,
      }))

      const commits = githubCommits.map((c: any) => ({
        commit_id: c.sha,
        commit_sha: c.sha,
        author: c.commit?.author?.name ?? c.author?.login ?? 'unknown',
        author_login: c.author?.login ?? '',
        author_avatar_url: c.author?.avatar_url ?? '',
        message: c.commit?.message?.split('\n')[0] ?? '',
        full_message: c.commit?.message ?? '',
        branch: '',   // GitHub commits endpoint doesn't return branch directly
        github_url: c.html_url,
        created_at: c.commit?.author?.date ?? new Date().toISOString(),
        stats_url: c.url, // API URL to fetch full commit details
      }))

      return NextResponse.json({ pull_requests, commits, source: 'live', repo_name: `${owner}/${repo}`, all_repos: allRepos })
    }

    // 5. Fallback to webhook-stored DB data if live fetch fails
    if (integrationId) {
      const { data: prs } = await adminClient
        .from('github_pull_requests')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('integration_id', integrationId)
        .order('github_updated_at', { ascending: false })
        .limit(20)

      const { data: commits } = await adminClient
        .from('github_commits')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('integration_id', integrationId)
        .order('created_at', { ascending: false })
        .limit(20)

      return NextResponse.json({ pull_requests: prs ?? [], commits: commits ?? [], source: 'db', repo_name: `${owner}/${repo}`, all_repos: allRepos })
    }

    // If GitHub API failed and no DB fallback, tell user why
    const errBody = await prsRes.json().catch(() => ({}))
    const msg = (errBody as any)?.message ?? 'GitHub API request failed'
    return NextResponse.json({ error: msg, code: 'github_api_error' }, { status: prsRes.status })

  } catch (err: any) {
    console.error('[github/activity] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
