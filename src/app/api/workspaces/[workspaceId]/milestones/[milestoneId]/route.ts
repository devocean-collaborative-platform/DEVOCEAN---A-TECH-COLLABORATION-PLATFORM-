// src/app/api/workspaces/[workspaceId]/milestones/[milestoneId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/auth'

interface RouteContext {
  params: Promise<{ workspaceId: string; milestoneId: string }>
}

// GET /api/workspaces/[workspaceId]/milestones/[milestoneId]
export async function GET(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId, milestoneId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    const { data: membership } = await supabase
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (!membership) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { data: milestone, error } = await supabase
      .from('workspace_milestones')
      .select('*')
      .eq('id', milestoneId)
      .eq('workspace_id', workspaceId)
      .single()

    if (error || !milestone) {
      return NextResponse.json({ error: 'Milestone not found' }, { status: 404 })
    }

    // Fetch related data safely
    const [
      { data: owner },
      { data: creator },
      { data: completer },
      { data: deliverables },
      { data: taskLinks },
      { data: deps },
      { data: risks },
      { data: updates },
      { data: activity }
    ] = await Promise.all([
      milestone.owner_id ? supabase.from('users').select('id, full_name, avatar_url').eq('id', milestone.owner_id).single() : Promise.resolve({ data: null }),
      milestone.created_by ? supabase.from('users').select('id, full_name, avatar_url').eq('id', milestone.created_by).single() : Promise.resolve({ data: null }),
      milestone.completed_by ? supabase.from('users').select('id, full_name, avatar_url').eq('id', milestone.completed_by).single() : Promise.resolve({ data: null }),
      supabase.from('milestone_deliverables').select(`
        *,
        owner:users!milestone_deliverables_owner_id_fkey(id, full_name, avatar_url),
        milestone_task_links(id, task_id, deliverable_id, task:workspace_tasks(task_id, title, status, assignee_ids))
      `).eq('milestone_id', milestoneId).order('created_at', { ascending: true }),
      supabase.from('milestone_task_links').select('id, task_id, deliverable_id, linked_at, task:workspace_tasks(status)').eq('milestone_id', milestoneId),
      supabase.from('milestone_dependencies').select('*').eq('milestone_id', milestoneId),
      supabase.from('milestone_risks').select('*').eq('milestone_id', milestoneId),
      supabase.from('milestone_updates').select('*').eq('milestone_id', milestoneId).order('created_at', { ascending: false }),
      supabase.from('milestone_activity').select('*').eq('milestone_id', milestoneId).order('created_at', { ascending: false })
    ])

    const enriched = {
      ...milestone,
      owner,
      creator,
      completer,
      milestone_deliverables: deliverables ?? [],
      milestone_task_links: taskLinks ?? [],
      milestone_dependencies: deps ?? [],
      milestone_risks: risks ?? [],
      milestone_updates: updates ?? [],
      milestone_activity: activity ?? []
    }

    const now = new Date()
    if (enriched.status === 'upcoming' && enriched.start_date && new Date(enriched.start_date) <= now) {
      enriched.status = 'in_progress'
    }

    return NextResponse.json(enriched)
  } catch (err: any) {
    console.error('[milestone GET]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// PATCH /api/workspaces/[workspaceId]/milestones/[milestoneId]
export async function PATCH(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId, milestoneId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    const { data: membership } = await supabase
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .in('role', ['owner', 'admin'])
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (!membership) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await req.json()

    // If marking as completed, validate prerequisites
    if (body.status === 'completed') {
      const { data: ms } = await supabase
        .from('workspace_milestones')
        .select(`
          milestone_deliverables(status),
          milestone_risks(status, severity)
        `)
        .eq('id', milestoneId)
        .single()

      const deliverables = (ms as any)?.milestone_deliverables ?? []
      const risks = (ms as any)?.milestone_risks ?? []
      const openCriticalRisks = risks.filter((r: any) => r.status !== 'resolved' && r.severity === 'critical')

      if (openCriticalRisks.length > 0) {
        return NextResponse.json({
          error: `Cannot complete: ${openCriticalRisks.length} unresolved critical risk(s)`,
          blockers: { critical_risks: openCriticalRisks.length }
        }, { status: 400 })
      }

      body.completed_at = new Date().toISOString()
      body.completed_by = user.id
      body.progress = 100
      body.health = 'completed'
    }

    const { data: updated, error } = await supabase
      .from('workspace_milestones')
      .update({ ...body, updated_at: new Date().toISOString() })
      .eq('id', milestoneId)
      .eq('workspace_id', workspaceId)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json(updated)
  } catch (err: any) {
    console.error('[milestone PATCH]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// DELETE /api/workspaces/[workspaceId]/milestones/[milestoneId]
export async function DELETE(req: NextRequest, ctx: RouteContext) {
  try {
    const { workspaceId, milestoneId } = await ctx.params
    const user = await requireAuth()
    const supabase = await createAdminClient()

    const { data: membership } = await supabase
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .in('role', ['owner', 'admin'])
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (!membership) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Soft-delete: archive instead of hard delete
    const { error } = await supabase
      .from('workspace_milestones')
      .update({ status: 'archived', updated_at: new Date().toISOString() })
      .eq('id', milestoneId)
      .eq('workspace_id', workspaceId)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('[milestone DELETE]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
