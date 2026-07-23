// src/app/api/workspaces/[workspaceId]/github/invite/route.ts
// POST — invite a workspace member to the GitHub repo + create identity record
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { verifyAdminRole, getRepoContext, ghHeaders } from '@/lib/github/workspaceGithub'

type Ctx = { params: Promise<{ workspaceId: string }> }

export async function POST(req: NextRequest, { params }: Ctx) {
  const { workspaceId } = await params
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const inviterId = await getSupabaseUserId(clerkId)
  if (!inviterId) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // Only admins and owners can invite
  if (!(await verifyAdminRole(workspaceId, inviterId)))
    return NextResponse.json({ error: 'Only admins and owners can invite contributors' }, { status: 403 })

  const { user_id, github_username, role = 'push' } = await req.json()
  if (!user_id || !github_username)
    return NextResponse.json({ error: 'user_id and github_username are required' }, { status: 400 })

  const supabase = await createAdminClient()

  // Fetch the workspace member's full name for identity stamping
  const { data: member } = await supabase
    .from('users')
    .select('full_name, username')
    .eq('id', user_id)
    .single()

  if (!member) return NextResponse.json({ error: 'Member not found' }, { status: 404 })

  const firstName = member.full_name?.split(' ')[0]?.toLowerCase() ?? member.username ?? 'member'
  const lastName = member.full_name?.split(' ').slice(1).join('').toLowerCase() ?? ''
  const devoceanEmail = `${firstName}${lastName ? '.' + lastName : ''}@devocean.work`

  // Send GitHub invitation
  try {
    const ctx = await getRepoContext(workspaceId)

    // GITHUB_TOKEN must have `repo` scope (or `admin:org` for orgs) to invite collaborators.
    // A public read-only token will return 401/403 from GitHub.
    if (!ctx.token) {
      return NextResponse.json(
        { error: 'GitHub token not configured on server. Contact your workspace admin.' },
        { status: 503 }
      )
    }

    const ghRes = await fetch(
      `https://api.github.com/repos/${ctx.owner}/${ctx.repo}/collaborators/${github_username}`,
      { method: 'PUT', headers: ghHeaders(ctx.token), body: JSON.stringify({ permission: role }) }
    )
    // 201 = new invite, 204 = already has access — both are fine
    if (ghRes.status !== 201 && ghRes.status !== 204) {
      const err = await ghRes.json().catch(() => ({}))
      const ghMsg: string = (err as any).message ?? 'GitHub invite failed'

      // Give actionable messages for common GitHub error codes
      let userMsg = ghMsg
      if (ghRes.status === 401) {
        userMsg = 'GitHub token is invalid or expired. Ask your workspace admin to refresh the GITHUB_TOKEN.'
      } else if (ghRes.status === 403) {
        userMsg = 'GitHub token lacks permission to invite collaborators. It needs `repo` scope (or `admin:org` for org repos).'
      } else if (ghRes.status === 404) {
        userMsg = `GitHub user "${github_username}" not found, or the repository is not accessible with the current token.`
      } else if (ghRes.status === 422) {
        userMsg = `Cannot invite "${github_username}": ${ghMsg}`
      }

      return NextResponse.json({ error: userMsg }, { status: ghRes.status })
    }
  } catch (e: any) {
    if (typeof e === 'string') return NextResponse.json({ error: e, code: 'not_connected' }, { status: 404 })
    return NextResponse.json({ error: 'Failed to reach GitHub API' }, { status: 502 })
  }

  // Upsert identity record
  await supabase
    .from('workspace_github_members')
    .upsert({
      workspace_id: workspaceId,
      user_id,
      github_username,
      devocean_email: devoceanEmail,
      repo_role: role,
      invited_by: inviterId,
    }, { onConflict: 'workspace_id,user_id' })

  return NextResponse.json({
    success: true,
    devocean_email: devoceanEmail,
    git_config: {
      name: member.full_name ?? github_username,
      email: devoceanEmail,
    },
  })
}
