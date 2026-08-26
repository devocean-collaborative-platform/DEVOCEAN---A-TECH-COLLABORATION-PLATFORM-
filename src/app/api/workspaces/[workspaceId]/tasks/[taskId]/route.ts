import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { updateGitHubIssue } from '@/lib/github/syncUtils'
import { sanitizeTaskPlanningMetadata } from '@/lib/tasks/planningMetadata'

type Params = { params: Promise<{ workspaceId: string; taskId: string }> }

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { workspaceId, taskId } = await params

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createClient()
    const adminClient = await createAdminClient()

    // Verify membership using adminClient to bypass RLS on the membership table
    const { data: member } = await adminClient
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })

    const body = await request.json()
    const {
      title, description, status, priority,
      assignee_ids, due_date, order_index, is_archived,
      metadata,
    } = body

    const isAuthority = member.role === 'owner' || member.role === 'admin'

    // 1. Strict Member Restrictions
    if (!isAuthority) {
      // Check if trying to update restricted fields
      // Members can only update metadata (subtasks), status, and due_date
      const restrictedFields = [title, description, priority, assignee_ids, is_archived]
      if (restrictedFields.some(f => f !== undefined)) {
        return Response.json({ 
          error: 'Forbidden', 
          message: 'Members can only update status, deadlines, and subtasks. Title, Priority, and Assignees are restricted to Admins.' 
        }, { status: 403 })
      }
    }

    // Snapshot current task for activity log — scoped to workspaceId to prevent IDOR
    const { data: current } = await (adminClient as any)
      .from('workspace_tasks')
      .select('status, title, metadata, github_issue_number')
      .eq('task_id', taskId)
      .eq('workspace_id', workspaceId)
      .single()

    // Guard: task must belong to this workspace
    if (!current) {
      return Response.json({ error: 'Task not found in this workspace' }, { status: 404 })
    }

    // Build partial update object
    const update: Record<string, any> = { updated_at: new Date().toISOString() }
    if (title        !== undefined) update.title        = title
    if (description  !== undefined) update.description  = description
    if (priority     !== undefined) update.priority     = priority
    if (assignee_ids !== undefined) update.assignee_ids = assignee_ids
    if (due_date     !== undefined) update.due_date     = due_date
    if (metadata     !== undefined) {
      const sanitizedMetadata = sanitizeTaskPlanningMetadata(metadata)
      if (sanitizedMetadata.dependency_ids?.includes(taskId)) {
        return Response.json({ error: 'A task cannot depend on itself.' }, { status: 400 })
      }
      update.metadata = sanitizedMetadata
    }
    if (order_index  !== undefined) update.order_index  = order_index
    if (is_archived !== undefined) {
      update.is_archived = is_archived
    }
    if (status !== undefined) {
      update.status       = status
      update.completed_at = status === 'done' ? new Date().toISOString() : null
    }

    const { data: task, error } = await (adminClient as any)
      .from('workspace_tasks')
      .update(update)
      .eq('task_id', taskId)
      .eq('workspace_id', workspaceId) // IDOR fix: scope update to the correct workspace
      .select()
      .single()

    if (error) throw error

    // Log status transitions
    if (status && current && status !== current.status) {
      await (adminClient as any).from('task_activities').insert({
        workspace_id: workspaceId,
        task_id: taskId,
        user_id: supabaseUserId,
        action: 'moved',
        from_value: current.status,
        to_value: status,
        details: { type: 'kanban_status', title: current.title },
      })
    }

    // GitHub Issues outbound sync (fire-and-forget)
    if (current?.github_issue_number) {
      const ghUpdates: { title?: string; status?: string } = {}
      if (title !== undefined) ghUpdates.title = title
      if (status !== undefined) ghUpdates.status = status
      if (Object.keys(ghUpdates).length > 0) {
        updateGitHubIssue(workspaceId, current.github_issue_number, ghUpdates)
          .catch(err => console.error('[TASK_PATCH] GitHub sync error:', err))
      }
    }

    // Log internal state transitions
    if (metadata && current && metadata.internal_state) {
      const currentInternalState = current.metadata?.internal_state || 'normal'
      if (metadata.internal_state !== currentInternalState) {
        await (adminClient as any).from('task_activities').insert({
          workspace_id: workspaceId,
          task_id: taskId,
          user_id: supabaseUserId,
          action: 'internal_state_change',
          from_value: currentInternalState,
          to_value: metadata.internal_state,
          details: { 
            type: 'internal_state',
            blocked_reason: metadata.blocked_reason,
            waiting_on: metadata.waiting_on_member_id 
          },
        })
      }
    }

    return NextResponse.json(task)
  } catch (error: any) {
    console.error('[TASK_PATCH]', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { workspaceId, taskId } = await params

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createClient()
    const adminClient = await createAdminClient()

    // Verify membership using adminClient
    const { data: member } = await adminClient
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })

    // Check task ownership/permission — scoped to workspaceId to prevent IDOR
    const { data: taskToDelete } = await adminClient
      .from('workspace_tasks')
      .select('created_by')
      .eq('task_id', taskId)
      .eq('workspace_id', workspaceId)
      .maybeSingle()

    if (!taskToDelete) return Response.json({ error: 'Task not found' }, { status: 404 })

    const canDelete = member.role === 'owner' || member.role === 'admin' || taskToDelete.created_by === supabaseUserId
    if (!canDelete) {
      return Response.json({ error: 'Forbidden', message: 'You can only delete tasks you created' }, { status: 403 })
    }

    const { error } = await (adminClient as any)
      .from('workspace_tasks')
      .delete()
      .eq('task_id', taskId)
      .eq('workspace_id', workspaceId) // IDOR fix: scope delete to the correct workspace

    if (error) throw error
    return new NextResponse(null, { status: 204 })
  } catch (error: any) {
    console.error('[TASK_DELETE]', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
