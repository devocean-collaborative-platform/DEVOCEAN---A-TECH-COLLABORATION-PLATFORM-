import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkAccountStatus, getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'

export async function POST(_request: Request, { params }: { params: Promise<{ workspaceId: string; threadId: string }> }) {
  try {
    const { workspaceId, threadId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()
    const accountStatus = await checkAccountStatus(clerkId)
    if (accountStatus) return accountStatus
    const userId = await getSupabaseUserId(clerkId)
    if (!userId) return Response.json({ error: 'User not found' }, { status: 404 })
    const db = await createAdminClient()
    const [{ data: member }, { data: thread }] = await Promise.all([
      db.from('workspace_members').select('role').eq('workspace_id', workspaceId).eq('user_id', userId).eq('status', 'active').maybeSingle(),
      db.from('discussion_threads').select('*').eq('id', threadId).eq('workspace_id', workspaceId).maybeSingle(),
    ])
    if (!member || !thread) return Response.json({ error: 'Thread not found or access denied' }, { status: 404 })
    if (thread.linked_task_id) return Response.json({ task_id: thread.linked_task_id, already_linked: true })

    const { data: last } = await db.from('workspace_tasks').select('order_index').eq('workspace_id', workspaceId).eq('status', 'todo').order('order_index', { ascending: false }).limit(1).maybeSingle()
    const { data: task, error: taskError } = await db.from('workspace_tasks').insert({
      workspace_id: workspaceId, title: thread.title, description: thread.body || null,
      status: 'todo', priority: 'medium', assignee_ids: [userId], created_by: userId,
      order_index: (last?.order_index ?? -1) + 1,
      metadata: { linked_thread_id: threadId, thread_url: `/active-team/${workspaceId}?thread=${threadId}` },
    }).select('*').single()
    if (taskError) throw taskError
    const { error: linkError } = await db.from('discussion_threads').update({ linked_task_id: task.task_id, workflow_status: 'converted_to_task' }).eq('id', threadId).eq('workspace_id', workspaceId).is('linked_task_id', null)
    if (linkError) { await db.from('workspace_tasks').delete().eq('task_id', task.task_id); throw linkError }
    return Response.json({ task }, { status: 201 })
  } catch (error) {
    console.error('[thread convert]', error)
    return Response.json({ error: 'Unable to convert thread to task' }, { status: 500 })
  }
}
