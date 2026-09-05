// src/app/api/workspaces/[workspaceId]/milestones/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/auth'

interface RouteContext {
  params: Promise<{ workspaceId: string }>
}

// GET /api/workspaces/[workspaceId]/milestones
export async function GET(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    // Verify membership
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (!membership) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const url = new URL(req.url)
    const status   = url.searchParams.get('status')
    const health   = url.searchParams.get('health')
    const priority = url.searchParams.get('priority')
    const search   = url.searchParams.get('search')

    let query = supabase
      .from('workspace_milestones')
      .select(`
        *,
        owner:users!workspace_milestones_owner_id_fkey(id, full_name, avatar_url),
        creator:users!workspace_milestones_created_by_fkey(id, full_name, avatar_url),
        milestone_deliverables(id, name, status, progress, target_date),
        milestone_task_links(
          id, task_id,
          task:workspace_tasks!milestone_task_links_task_id_fkey(task_id, title, status)
        ),
        milestone_risks(id, severity, status),
        milestone_dependencies(
          id, depends_on_milestone, dependency_type,
          depends_on:workspace_milestones!milestone_dependencies_depends_on_milestone_fkey(
            id, name, health, status, progress, target_date
          )
        )
      `)
      .eq('workspace_id', workspaceId)
      .neq('status', 'archived')
      .order('created_at', { ascending: false })

    if (status) query = query.eq('status', status)
    if (health)  query = query.eq('health', health)
    if (priority) query = query.eq('priority', priority)
    if (search)  query = query.ilike('name', `%${search}%`)

    const { data: milestones, error } = await query
    if (error) throw error

    return NextResponse.json(milestones ?? [])
  } catch (err: any) {
    console.error('[milestones GET]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// POST /api/workspaces/[workspaceId]/milestones
export async function POST(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    // Verify admin/owner
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .in('role', ['owner', 'admin'])
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (!membership) {
      return NextResponse.json({ error: 'Only admins and owners can create milestones' }, { status: 403 })
    }

    const body = await req.json()
    const {
      name, description, objective,
      owner_id, supporting_member_ids,
      start_date, target_date,
      priority, health,
      deliverables: deliverablePayloads = []
    } = body

    if (!name?.trim()) {
      return NextResponse.json({ error: 'Milestone name is required' }, { status: 400 })
    }

    // Determine status
    const now = new Date()
    const startD = start_date ? new Date(start_date) : null
    let status: string = 'upcoming'
    if (startD && startD <= now) status = 'in_progress'

    const { data: milestone, error: mError } = await supabase
      .from('workspace_milestones')
      .insert({
        workspace_id: workspaceId,
        name: name.trim(),
        description: description?.trim() ?? null,
        objective: objective?.trim() ?? null,
        owner_id: owner_id ?? null,
        supporting_member_ids: supporting_member_ids ?? [],
        start_date: start_date ?? null,
        target_date: target_date ?? null,
        priority: priority ?? 'medium',
        health: health ?? 'on_track',
        status,
        created_by: user.id,
      })
      .select()
      .single()

    if (mError) throw mError

    // Create deliverables if provided
    if (deliverablePayloads.length > 0) {
      const deliverables = deliverablePayloads.map((d: any) => ({
        milestone_id: milestone.id,
        name: d.name.trim(),
        description: d.description?.trim() ?? null,
        owner_id: d.owner_id ?? null,
        target_date: d.target_date ?? null,
      }))
      await supabase.from('milestone_deliverables').insert(deliverables)
    }

    return NextResponse.json(milestone, { status: 201 })
  } catch (err: any) {
    console.error('[milestones POST]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
