// src/app/api/workspaces/[workspaceId]/github/pr-threads/[threadId]/audit/route.ts
// GET — full accountability audit trail for a PR thread
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { verifyMembership } from '@/lib/github/workspaceGithub'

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
    .from('pr_approval_audit')
    .select(`*, reviewer:users!pr_approval_audit_reviewer_id_fkey(full_name, avatar_url)`)
    .eq('thread_id', threadId)
    .order('created_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const entries = (data ?? []).map((e: any) => ({
    ...e,
    reviewer_name: e.reviewer?.full_name ?? null,
    reviewer_avatar: e.reviewer?.avatar_url ?? null,
    reviewer: undefined,
  }))

  return NextResponse.json(entries)
}
