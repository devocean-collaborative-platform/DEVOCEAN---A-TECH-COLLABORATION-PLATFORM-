// src/app/api/workspaces/[workspaceId]/milestones/[milestoneId]/risks/route.ts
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
      .from('milestone_risks')
      .select(`*, owner:users!milestone_risks_owner_id_fkey(id, full_name, avatar_url)`)
      .eq('milestone_id', milestoneId)
      .order('created_at', { ascending: false })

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
      .from('workspace_members').select('id')
      .eq('workspace_id', workspaceId).eq('user_id', user.id)
      .in('status', ['active', 'joined']).maybeSingle()
    if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json()
    const { title, description, severity, owner_id, resolution_date, related_deliverable_id } = body
    if (!title?.trim()) return NextResponse.json({ error: 'Title required' }, { status: 400 })

    const { data, error } = await supabase
      .from('milestone_risks')
      .insert({
        milestone_id: milestoneId,
        title: title.trim(), description, severity: severity ?? 'medium',
        owner_id: owner_id ?? user.id, resolution_date, related_deliverable_id
      })
      .select(`*, owner:users!milestone_risks_owner_id_fkey(id, full_name, avatar_url)`)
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
    const { riskId, ...updates } = body

    const { data, error } = await supabase
      .from('milestone_risks')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', riskId).eq('milestone_id', milestoneId)
      .select().single()

    if (error) throw error
    return NextResponse.json(data)
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
