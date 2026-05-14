import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextResponse } from 'next/server'

type Params = { params: Promise<{ workspaceId: string }> }

export async function GET(_request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()
    const { data: member, error: memberError } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (memberError) {
      return Response.json({ error: 'Database error', message: memberError.message }, { status: 500 })
    }
    if (!member) return Response.json({ error: 'Forbidden', message: 'Not a member' }, { status: 403 })

    const { data: tasks, error } = await adminClient
      .from('workspace_tasks')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('is_archived', false)
      .order('order_index', { ascending: true })

    if (error) {
      if (error.code === '42P01') {
        return Response.json({ error: 'Missing Table', message: "Table 'workspace_tasks' not found." }, { status: 500 })
      }
      throw error
    }

    return Response.json(tasks ?? [])
  } catch (error: any) {
    console.error('[TASKS_GET] Exception:', error)
    return Response.json({ 
      error: 'Internal server error', 
      message: error.message || 'Unknown exception'
    }, { status: 500 })
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // 1. Verify membership
    const { data: member, error: memberError } = await adminClient
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (memberError) {
      return Response.json({ error: 'Database error', message: memberError.message }, { status: 500 })
    }
    if (!member) return Response.json({ error: 'Forbidden', message: 'Not a member' }, { status: 403 })

    const body = await request.json()
    const { title, description, status, priority, assignee_ids, due_date, parent_task_id } = body

    if (!title?.trim()) {
      return Response.json({ error: 'Bad Request', message: 'Title is required' }, { status: 400 })
    }

    // 2. Get highest order_index
    const { data: lastTask, error: orderError } = await adminClient
      .from('workspace_tasks')
      .select('order_index')
      .eq('workspace_id', workspaceId)
      .eq('status', status || 'todo')
      .order('order_index', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (orderError) {
      if (orderError.code === '42P01') {
        return Response.json({ error: 'Missing Table', message: "Table 'workspace_tasks' not found. Please run migrations." }, { status: 500 })
      }
      return Response.json({ error: 'Database error', message: orderError.message }, { status: 500 })
    }

    const orderIndex = (lastTask?.order_index ?? -1) + 1

    // 3. Insert task
    let finalAssigneeIds = assignee_ids || []
    if (member.role === 'member') {
      finalAssigneeIds = [supabaseUserId] // Forced self-assignment
    }

    const { data: task, error: insertError } = await adminClient
      .from('workspace_tasks')
      .insert({
        workspace_id: workspaceId,
        title: title.trim(),
        description: description || null,
        status: status || 'todo',
        priority: priority || 'medium',
        assignee_ids: finalAssigneeIds,
        due_date: due_date || null,
        created_by: supabaseUserId,
        order_index: orderIndex,
        parent_task_id: parent_task_id || null,
      })
      .select()
      .single()

    if (insertError) {
      return Response.json({ error: 'Insert failed', message: insertError.message }, { status: 500 })
    }

    // 4. Log activity (fire-and-forget)
    adminClient.from('task_activity_log').insert({
      task_id: task.task_id,
      user_id: supabaseUserId,
      action: 'created',
      details: { title: task.title }
    }).then(({ error }) => {
      if (error) console.error('[TASKS_POST] Activity log error:', error)
    })

    return Response.json(task, { status: 201 })

  } catch (error: any) {
    console.error('[TASKS_POST] Exception:', error)
    return Response.json({ 
      error: 'Internal server error', 
      message: error.message || 'Unknown exception'
    }, { status: 500 })
  }
}
