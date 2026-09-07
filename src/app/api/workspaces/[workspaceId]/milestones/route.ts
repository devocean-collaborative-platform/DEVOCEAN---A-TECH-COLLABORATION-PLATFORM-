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

    // Simple query - no complex joins that can break
    let baseQuery = supabase
      .from('workspace_milestones')
      .select('*')
      .eq('workspace_id', workspaceId)
      .neq('status', 'archived')
      .order('created_at', { ascending: false })

    if (status) baseQuery = baseQuery.eq('status', status)
    if (health)  baseQuery = baseQuery.eq('health', health)
    if (priority) baseQuery = baseQuery.eq('priority', priority)
    if (search)  baseQuery = baseQuery.ilike('name', `%${search}%`)

    const { data: milestones, error } = await baseQuery
    if (error) throw error

    if (!milestones || milestones.length === 0) {
      return NextResponse.json([])
    }

    // Fetch related data separately so a join failure never blocks milestones loading
    const ids = milestones.map(m => m.id)

    const [
      { data: owners },
      { data: deliverables },
      { data: taskLinks },
      { data: risks },
    ] = await Promise.all([
      supabase.from('users').select('id, full_name, avatar_url').in('id', milestones.map(m => m.owner_id).filter(Boolean)),
      supabase.from('milestone_deliverables').select('id, milestone_id, name, status, progress, target_date').in('milestone_id', ids),
      supabase.from('milestone_task_links').select('id, milestone_id, task_id, task:workspace_tasks(status)').in('milestone_id', ids),
      supabase.from('milestone_risks').select('id, milestone_id, severity, status').in('milestone_id', ids),
    ])

    const ownerMap = Object.fromEntries((owners ?? []).map(u => [u.id, u]))

    const now = new Date()
    const enriched = milestones.map(m => {
      if (m.status === 'upcoming' && m.start_date && new Date(m.start_date) <= now) {
        m.status = 'in_progress'
      }
      return {
        ...m,
        owner: m.owner_id ? (ownerMap[m.owner_id] ?? null) : null,
        milestone_deliverables: (deliverables ?? []).filter(d => d.milestone_id === m.id),
        milestone_task_links: (taskLinks ?? []).filter(t => t.milestone_id === m.id),
        milestone_risks: (risks ?? []).filter(r => r.milestone_id === m.id),
        milestone_dependencies: [],
      }
    })

    return NextResponse.json(enriched)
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
