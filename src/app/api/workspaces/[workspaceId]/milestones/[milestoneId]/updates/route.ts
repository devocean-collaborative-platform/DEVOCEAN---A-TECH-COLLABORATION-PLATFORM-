// src/app/api/workspaces/[workspaceId]/milestones/[milestoneId]/updates/route.ts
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
      .from('milestone_updates')
      .select(`*, author:users!milestone_updates_author_id_fkey(id, full_name, avatar_url)`)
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

    const { content, progress_snapshot, health_snapshot } = await req.json()
    if (!content?.trim()) return NextResponse.json({ error: 'Content required' }, { status: 400 })

    const { data, error } = await supabase
      .from('milestone_updates')
      .insert({ milestone_id: milestoneId, author_id: user.id, content: content.trim(), progress_snapshot, health_snapshot })
      .select(`*, author:users!milestone_updates_author_id_fkey(id, full_name, avatar_url)`)
      .single()

    if (error) throw error

    // Log activity
    await supabase.from('milestone_activity').insert({
      milestone_id: milestoneId,
      actor_id: user.id,
      action: 'update_posted',
      entity_type: 'update',
      new_value: content.substring(0, 120)
    })

    return NextResponse.json(data, { status: 201 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
