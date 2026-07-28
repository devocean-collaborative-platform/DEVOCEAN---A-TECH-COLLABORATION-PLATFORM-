// src/lib/github/syncUtils.ts
// Shared helper to push workspace task/comment changes to GitHub Issues

import { createAdminClient } from '@/lib/supabase/server'

/** Fetches owner/repo from the workspace's linked GitHub integration */
async function getRepoInfo(workspaceId: string): Promise<{ owner: string; repo: string; token: string } | null> {
  const adminClient = await createAdminClient()

  const { data: integration } = await adminClient
    .from('workspace_github_integration')
    .select('repo_url')
    .eq('workspace_id', workspaceId)
    .order('connected_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  let repoUrl = integration?.repo_url

  if (!repoUrl || repoUrl === 'PENDING_SELECTION') {
    const { data: workspace } = await adminClient
      .from('workspaces')
      .select('github_repo_url')
      .eq('id', workspaceId)
      .single()
    repoUrl = workspace?.github_repo_url ?? null
  }

  if (!repoUrl) return null

  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/\s?#]+)/)
  if (!match) return null

  const token = process.env.GITHUB_TOKEN
  if (!token) return null

  return { owner: match[1], repo: match[2].replace(/\.git$/, ''), token }
}

const GH_API = 'https://api.github.com'
const ghHeaders = (token: string) => ({
  Authorization: `token ${token}`,
  Accept: 'application/vnd.github.v3+json',
  'User-Agent': 'DEVOCEAN-Platform',
  'Content-Type': 'application/json',
})

/** Maps internal task priority → GitHub label name */
const PRIORITY_LABEL: Record<string, string> = {
  urgent: 'priority:urgent',
  high: 'priority:high',
  medium: 'priority:medium',
  low: 'priority:low',
}

/** Creates a GitHub Issue for a newly created task. Returns {issue_number, issue_id, issue_url} or null. */
export async function createGitHubIssue(
  workspaceId: string,
  title: string,
  body: string | null,
  priority: string
): Promise<{ number: number; id: number; html_url: string } | null> {
  try {
    const repo = await getRepoInfo(workspaceId)
    if (!repo) return null

    const res = await fetch(`${GH_API}/repos/${repo.owner}/${repo.repo}/issues`, {
      method: 'POST',
      headers: ghHeaders(repo.token),
      body: JSON.stringify({
        title,
        body: body ?? '',
        labels: PRIORITY_LABEL[priority] ? [PRIORITY_LABEL[priority]] : [],
      }),
    })

    if (!res.ok) {
      console.error('[syncUtils] createGitHubIssue failed:', await res.text())
      return null
    }

    const data = await res.json()
    return { number: data.number, id: data.id, html_url: data.html_url }
  } catch (err) {
    console.error('[syncUtils] createGitHubIssue exception:', err)
    return null
  }
}

/** Updates an existing GitHub Issue (title, state). Call on task PATCH. */
export async function updateGitHubIssue(
  workspaceId: string,
  issueNumber: number,
  updates: { title?: string; status?: string }
): Promise<void> {
  try {
    const repo = await getRepoInfo(workspaceId)
    if (!repo) return

    const payload: Record<string, any> = {}
    if (updates.title) payload.title = updates.title
    if (updates.status) payload.state = updates.status === 'done' ? 'closed' : 'open'

    await fetch(`${GH_API}/repos/${repo.owner}/${repo.repo}/issues/${issueNumber}`, {
      method: 'PATCH',
      headers: ghHeaders(repo.token),
      body: JSON.stringify(payload),
    })
  } catch (err) {
    console.error('[syncUtils] updateGitHubIssue exception:', err)
  }
}

/** Posts a comment on a GitHub Issue. Returns github_comment_id or null. */
export async function createGitHubIssueComment(
  workspaceId: string,
  issueNumber: number,
  body: string,
  authorName?: string
): Promise<number | null> {
  try {
    const repo = await getRepoInfo(workspaceId)
    if (!repo) return null

    const commentBody = authorName ? `**${authorName}** (via Devocean Workspace):\n\n${body}` : body

    const res = await fetch(`${GH_API}/repos/${repo.owner}/${repo.repo}/issues/${issueNumber}/comments`, {
      method: 'POST',
      headers: ghHeaders(repo.token),
      body: JSON.stringify({ body: commentBody }),
    })

    if (!res.ok) {
      console.error('[syncUtils] createGitHubIssueComment failed:', await res.text())
      return null
    }

    const data = await res.json()
    return data.id as number
  } catch (err) {
    console.error('[syncUtils] createGitHubIssueComment exception:', err)
    return null
  }
}
