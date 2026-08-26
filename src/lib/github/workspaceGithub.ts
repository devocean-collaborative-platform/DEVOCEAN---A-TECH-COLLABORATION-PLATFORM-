// src/lib/github/workspaceGithub.ts
// Shared helper: resolve workspace → GitHub owner/repo + token
import { createAdminClient } from '@/lib/supabase/server'
import { decryptForWorkspace } from '@/lib/encryption'

export interface RepoContext {
  owner: string
  repo: string
  token: string
  integrationId: string | null
  workspaceId: string
}

/**
 * Resolves workspace GitHub repo context (owner/repo/token).
 * Throws a string error message on failure.
 */
export async function getRepoContext(workspaceId: string, requestedRepo?: string): Promise<RepoContext> {
  const supabase = await createAdminClient()
  let repoUrl: string | null = null
  let integrationId: string | null = null
  let encryptedToken: string | null = null

  if (requestedRepo) {
    const { data: integration } = await supabase
      .from('workspace_github_integration')
      .select('integration_id, repo_url, github_token')
      .eq('workspace_id', workspaceId)
      .eq('repo_url', requestedRepo)
      .eq('is_active', true)
      .maybeSingle()
    repoUrl = integration?.repo_url ?? null
    integrationId = integration?.integration_id ?? null
    encryptedToken = integration?.github_token ?? null
  }

  // Fallback to primary repo if no specific one requested or found
  if (!repoUrl) {
    const { data: integration } = await supabase
      .from('workspace_github_integration')
      .select('integration_id, repo_url, github_token')
      .eq('workspace_id', workspaceId)
      .eq('is_active', true)
      .order('connected_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    repoUrl = integration?.repo_url ?? null
    integrationId = integration?.integration_id ?? null
    encryptedToken = integration?.github_token ?? null
  }

  if (!repoUrl) {
    const { data: ws } = await supabase
      .from('workspaces').select('github_repo_url').eq('id', workspaceId).single()
    repoUrl = ws?.github_repo_url ?? null
  }

  if (!repoUrl) throw 'No GitHub repository connected'

  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/\s?#]+)/)
  if (!match) throw 'Invalid repository URL'

  // Prefer the workspace-scoped, encrypted OAuth token. The server-level token is
  // retained only as a backwards-compatible fallback for integrations created before OAuth.
  const token = encryptedToken
    ? await decryptForWorkspace(encryptedToken, workspaceId)
    : process.env.GITHUB_TOKEN
  if (!token) throw 'No GitHub authorization available for this workspace'

  return {
    owner: match[1],
    repo: match[2].replace(/\.git$/, ''),
    token,
    integrationId,
    workspaceId,
  }
}

/** Verify user is an active member of the workspace. Returns supabase user id or null. */
export async function verifyMembership(workspaceId: string, supabaseUserId: string): Promise<boolean> {
  const supabase = await createAdminClient()
  const { data } = await supabase
    .from('workspace_members')
    .select('id, role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', supabaseUserId)
    .in('status', ['active', 'joined', 'accepted'])
    .maybeSingle()
  return !!data
}

/** Verify user is owner or admin. */
export async function verifyAdminRole(workspaceId: string, supabaseUserId: string): Promise<boolean> {
  const supabase = await createAdminClient()
  const { data } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', supabaseUserId)
    .in('status', ['active', 'joined', 'accepted'])
    .maybeSingle()
  return data?.role === 'owner' || data?.role === 'admin'
}

/** Standard GitHub API headers */
export function ghHeaders(token: string): HeadersInit {
  return {
    Authorization: `token ${token}`,
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'DEVOCEAN-Platform',
    'Content-Type': 'application/json',
  }
}
