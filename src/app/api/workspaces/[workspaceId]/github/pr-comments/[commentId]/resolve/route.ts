// src/app/api/workspaces/[workspaceId]/github/pr-comments/[commentId]/resolve/route.ts
// PATCH — mark a comment as resolved
import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { verifyMembership } from '@/lib/github/workspaceGithub'

type Ctx = { params: Promise<{ workspaceId: string; commentId: string }> }

export async function PATCH(_req: NextRequest, { params }: Ctx) {
  const { workspaceId, commentId } = await params
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const userId = await getSupabaseUserId(clerkId)
  if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })
  if (!(await verifyMembership(workspaceId, userId)))
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const supabase = await createAdminClient()
  const { error } = await supabase
    .from('pr_review_comments')
    .update({ is_resolved: true, resolved_by: userId, resolved_at: new Date().toISOString() })
    .eq('id', commentId)
    .eq('workspace_id', workspaceId) // workspace-scoped

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}
