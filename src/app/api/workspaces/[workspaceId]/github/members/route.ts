// src/app/api/workspaces/[workspaceId]/github/members/route.ts
// GET — list all workspace members who have been linked to the GitHub repo
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { verifyMembership } from '@/lib/github/workspaceGithub'

type Ctx = { params: Promise<{ workspaceId: string }> }

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { workspaceId } = await params
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const userId = await getSupabaseUserId(clerkId)
  if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (!(await verifyMembership(workspaceId, userId)))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = await createAdminClient()
  const { data, error } = await supabase
    .from('workspace_github_members')
    .select(`*, user:users!workspace_github_members_user_id_fkey(full_name, avatar_url)`)
    .eq('workspace_id', workspaceId)
    .order('invited_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const members = (data ?? []).map((m: any) => ({
    ...m,
    user_name: m.user?.full_name ?? null,
    user_avatar: m.user?.avatar_url ?? null,
    user: undefined,
  }))

  return NextResponse.json(members)
}
