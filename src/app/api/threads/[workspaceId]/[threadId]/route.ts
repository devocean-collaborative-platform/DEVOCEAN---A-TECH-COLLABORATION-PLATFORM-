import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkAccountStatus, getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'

const statuses = new Set(['open', 'in_discussion', 'converted_to_task', 'resolved'])

export async function PATCH(request: Request, { params }: { params: Promise<{ workspaceId: string; threadId: string }> }) {
  try {
    const { workspaceId, threadId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()
    const accountStatus = await checkAccountStatus(clerkId)
    if (accountStatus) return accountStatus
    const userId = await getSupabaseUserId(clerkId)
    if (!userId) return Response.json({ error: 'User not found' }, { status: 404 })
    const body = await request.json()
    const db = await createAdminClient()
    const [{ data: membership }, { data: thread }] = await Promise.all([
      db.from('workspace_members').select('role').eq('workspace_id', workspaceId).eq('user_id', userId).eq('status', 'active').maybeSingle(),
      db.from('discussion_threads').select('id, created_by').eq('id', threadId).eq('workspace_id', workspaceId).maybeSingle(),
    ])
    if (!membership || !thread) return Response.json({ error: 'Thread not found or access denied' }, { status: 404 })
    const isAuthority = ['owner', 'admin'].includes(membership.role)
    if (!isAuthority && thread.created_by !== userId) return Response.json({ error: 'Only the thread author or workspace managers can update this thread' }, { status: 403 })

    const update: Record<string, unknown> = {}
    if (body.workflow_status !== undefined) {
      if (!statuses.has(body.workflow_status)) return Response.json({ error: 'Invalid workflow status' }, { status: 400 })
      update.workflow_status = body.workflow_status
      update.is_resolved = body.workflow_status === 'resolved'
      update.resolved_at = body.workflow_status === 'resolved' ? new Date().toISOString() : null
    }
    if (body.tags !== undefined) {
      if (!Array.isArray(body.tags)) return Response.json({ error: 'Tags must be an array' }, { status: 400 })
      update.tags = [...new Set(body.tags.filter((tag: unknown): tag is string => typeof tag === 'string').map((tag: string) => tag.trim().slice(0, 32)).filter(Boolean))].slice(0, 8)
    }
    if (body.decision_reply_id !== undefined) update.decision_reply_id = body.decision_reply_id || null
    if (!Object.keys(update).length) return Response.json({ error: 'No supported changes' }, { status: 400 })

    const { data, error } = await db.from('discussion_threads').update(update).eq('id', threadId).eq('workspace_id', workspaceId).select('*').single()
    if (error) throw error
    return Response.json(data)
  } catch (error) {
    console.error('[thread PATCH]', error)
    return Response.json({ error: 'Unable to update thread' }, { status: 500 })
  }
}
