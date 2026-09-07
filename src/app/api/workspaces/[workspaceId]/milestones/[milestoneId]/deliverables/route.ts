// src/app/api/workspaces/[workspaceId]/milestones/[milestoneId]/deliverables/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/auth'

interface RouteContext {
  params: Promise<{ workspaceId: string; milestoneId: string }>
}

export async function GET(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId, milestoneId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    const { data: membership } = await supabase
      .from('workspace_members').select('id')
      .eq('workspace_id', workspaceId).eq('user_id', user.id)
      .in('status', ['active', 'joined']).maybeSingle()
    if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data, error } = await supabase
      .from('milestone_deliverables')
      .select(`*, owner:users!milestone_deliverables_owner_id_fkey(id, full_name, avatar_url),
        milestone_task_links(id, task_id, task:workspace_tasks(id, task_id, title, status))`)
      .eq('milestone_id', milestoneId)
      .order('created_at', { ascending: true })

    if (error) throw error
    return NextResponse.json(data ?? [])
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId, milestoneId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    // Check membership (owners & admins can edit; all members can link tasks)
    const { data: membership } = await supabase
      .from('workspace_members').select('id, role')
      .eq('workspace_id', workspaceId).eq('user_id', user.id)
      .in('status', ['active', 'joined']).maybeSingle()
    if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json()

    // ── Branch A: Link an existing task to a deliverable ──────────────────────
    if (body.linkTask === true) {
      const { deliverableId, taskId } = body
      if (!deliverableId || !taskId) {
        return NextResponse.json({ error: 'deliverableId and taskId are required' }, { status: 400 })
      }

      // Verify the deliverable belongs to this milestone
      const { data: deliverable } = await supabase
        .from('milestone_deliverables')
        .select('id')
        .eq('id', deliverableId)
        .eq('milestone_id', milestoneId)
        .maybeSingle()
      if (!deliverable) return NextResponse.json({ error: 'Deliverable not found' }, { status: 404 })

      // Verify the task belongs to this workspace
      const { data: task } = await supabase
        .from('workspace_tasks')
        .select('task_id, title, status')
        .eq('task_id', taskId)
        .eq('workspace_id', workspaceId)
        .maybeSingle()
      if (!task) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

      // Upsert to avoid duplicate links
      const { data: link, error: linkError } = await supabase
        .from('milestone_task_links')
        .upsert(
          {
            milestone_id: milestoneId,
            deliverable_id: deliverableId,
            task_id: taskId,
            linked_by: user.id,
          },
          { onConflict: 'milestone_id,task_id,deliverable_id', ignoreDuplicates: true }
        )
        .select()
        .maybeSingle()

      if (linkError) throw linkError

      return NextResponse.json({ success: true, link }, { status: 201 })
    }

    // ── Branch B: Create a new deliverable (owner/admin only) ─────────────────
    if (!['owner', 'admin'].includes(membership.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { name, description, owner_id, target_date, notes } = body
    if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 })

    const { data, error } = await supabase
      .from('milestone_deliverables')
      .insert({ milestone_id: milestoneId, name: name.trim(), description, owner_id, target_date, notes })
      .select(`*, owner:users!milestone_deliverables_owner_id_fkey(id, full_name, avatar_url)`)
      .single()

    if (error) throw error
    return NextResponse.json(data, { status: 201 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId, milestoneId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    const { data: membership } = await supabase
      .from('workspace_members').select('id, role')
      .eq('workspace_id', workspaceId).eq('user_id', user.id)
      .in('status', ['active', 'joined']).maybeSingle()
    if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json()
    const { deliverableId, ...updates } = body

    const { data, error } = await supabase
      .from('milestone_deliverables')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', deliverableId)
      .eq('milestone_id', milestoneId)
      .select()
      .single()

    if (error) throw error
    return NextResponse.json(data)
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId, milestoneId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    const { data: membership } = await supabase
      .from('workspace_members').select('id, role')
      .eq('workspace_id', workspaceId).eq('user_id', user.id)
      .in('status', ['active', 'joined']).maybeSingle()
    if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json()

    // ── Unlink a task from a deliverable ──────────────────────────────────────
    if (body.unlinkTask === true) {
      const { deliverableId, taskId } = body
      if (!deliverableId || !taskId) {
        return NextResponse.json({ error: 'deliverableId and taskId are required' }, { status: 400 })
      }

      const { error } = await supabase
        .from('milestone_task_links')
        .delete()
        .eq('milestone_id', milestoneId)
        .eq('deliverable_id', deliverableId)
        .eq('task_id', taskId)

      if (error) throw error
      return NextResponse.json({ success: true })
    }

    // ── Delete a deliverable (owner/admin only) ───────────────────────────────
    if (!['owner', 'admin'].includes(membership.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const { deliverableId } = body
    if (!deliverableId) return NextResponse.json({ error: 'deliverableId required' }, { status: 400 })

    const { error } = await supabase
      .from('milestone_deliverables')
      .delete()
      .eq('id', deliverableId)
      .eq('milestone_id', milestoneId)

    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
