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
        milestone_task_links(id, task_id, task:workspace_tasks(id, title, status))`)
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

    const { data: membership } = await supabase
      .from('workspace_members').select('id, role')
      .eq('workspace_id', workspaceId).eq('user_id', user.id)
      .in('role', ['owner', 'admin']).in('status', ['active', 'joined']).maybeSingle()
    if (!membership) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const body = await req.json()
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
