// src/app/api/workspaces/[workspaceId]/github/pr-diff/[prNumber]/route.ts
// GET — fetch PR file diff from GitHub API (proxied to avoid CORS + auth exposure)
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { verifyMembership, getRepoContext, ghHeaders } from '@/lib/github/workspaceGithub'

type Ctx = { params: Promise<{ workspaceId: string; prNumber: string }> }

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { workspaceId, prNumber } = await params
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const userId = await getSupabaseUserId(clerkId)
  if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (!(await verifyMembership(workspaceId, userId)))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  try {
    const ctx = await getRepoContext(workspaceId)

    const [prRes, filesRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${ctx.owner}/${ctx.repo}/pulls/${prNumber}`, { headers: ghHeaders(ctx.token) }),
      fetch(`https://api.github.com/repos/${ctx.owner}/${ctx.repo}/pulls/${prNumber}/files`, { headers: ghHeaders(ctx.token) }),
    ])

    if (!prRes.ok || !filesRes.ok)
      return NextResponse.json({ error: 'GitHub API error' }, { status: 502 })

    const [pr, filesRaw]: [any, any[]] = await Promise.all([prRes.json(), filesRes.json()])

    const files = filesRaw.map((f: any) => ({
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      patch: f.patch ?? null,
    }))

    return NextResponse.json({
      pr_number: Number(prNumber),
      title: pr.title,
      files,
      stats: {
        additions: pr.additions ?? 0,
        deletions: pr.deletions ?? 0,
        changed_files: pr.changed_files ?? files.length,
      },
    })
  } catch (err: any) {
    if (typeof err === 'string') return NextResponse.json({ error: err, code: 'not_connected' }, { status: 404 })
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
