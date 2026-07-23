// src/features/github-activity/services/repoService.ts
import type { GitHubMember, ContributorStats } from '../types'
import { GitHubRole } from '../types'

const base = (wid: string) => `/api/workspaces/${wid}/github`

export const repoService = {
  getGitHubMembers: async (workspaceId: string): Promise<GitHubMember[]> => {
    const res = await fetch(`${base(workspaceId)}/members`)
    if (!res.ok) throw new Error('Failed to fetch GitHub members')
    return res.json()
  },

  getContributorStats: async (workspaceId: string): Promise<ContributorStats[]> => {
    const res = await fetch(`${base(workspaceId)}/contributor-stats`)
    if (!res.ok) throw new Error('Failed to fetch stats')
    return res.json()
  },

  inviteContributor: async (
    workspaceId: string,
    userId: string,
    githubUsername: string,
    role: GitHubRole
  ): Promise<{ devocean_email: string; git_config: { name: string; email: string } }> => {
    const res = await fetch(`${base(workspaceId)}/invite`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ user_id: userId, github_username: githubUsername, role }),
    })
    // Parse body ONCE — a Response body stream can only be consumed once.
    const json = await res.json().catch(() => ({ error: `Server error (${res.status})` }))
    if (!res.ok) {
      const msg = json?.error ?? json?.message ?? 'Invite failed'
      throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg))
    }
    return json
  },

  getRepoInfo: async (workspaceId: string): Promise<{ repo_name: string; github_url: string } | null> => {
    const res = await fetch(`${base(workspaceId)}/activity`)
    if (!res.ok) return null
    const data = await res.json()
    return { repo_name: data.repo_name, github_url: data.github_url }
  },
}
