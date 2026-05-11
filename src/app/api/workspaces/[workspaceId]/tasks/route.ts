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

    const supabase = await createClient()

    // Verify membership
    const { data: member } = await supabase
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })

    const { data: tasks, error } = await (supabase as any)
      .from('workspace_tasks')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('is_archived', false)
      .order('order_index', { ascending: true })

    if (error) throw error
    return NextResponse.json(tasks ?? [])
  } catch (error: any) {
    console.error('[TASKS_GET]', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { workspaceId } = await params

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createClient()
    const adminClient = await createAdminClient()

    // Verify membership
    const { data: member } = await supabase
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })

    const body = await request.json()
    const { title, description, status, priority, assignee_ids, due_date } = body

    if (!title?.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    }

    // Get highest order_index in column to append at end
    const { data: lastTask } = await (adminClient as any)
      .from('workspace_tasks')
      .select('order_index')
      .eq('workspace_id', workspaceId)
      .eq('status', status || 'todo')
      .order('order_index', { ascending: false })
      .limit(1)
      .maybeSingle()

    const orderIndex = (lastTask?.order_index ?? -1) + 1

    const { data: task, error } = await (adminClient as any)
      .from('workspace_tasks')
      .insert({
        workspace_id: workspaceId,
        title: title.trim(),
        description: description || null,   // AES-256-GCM encrypted on client
        status: status || 'todo',
        priority: priority || 'medium',
        assignee_ids: assignee_ids || [],
        due_date: due_date || null,
        created_by: supabaseUserId,
        order_index: orderIndex,
      })
      .select()
      .single()

    if (error) throw error

    // Fire-and-forget activity log
    void (adminClient as any).from('task_activity_log').insert({
      task_id: task.task_id,
      user_id: supabaseUserId,
      action: 'created',
      to_status: task.status,
      details: { title: task.title },
    })

    return NextResponse.json(task, { status: 201 })
  } catch (error: any) {
    console.error('[TASKS_POST]', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
