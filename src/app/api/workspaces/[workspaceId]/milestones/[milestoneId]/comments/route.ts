// src/app/api/workspaces/[workspaceId]/milestones/[milestoneId]/comments/route.ts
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
      .from('milestone_comments')
      .select(`*, author:users!milestone_comments_author_id_fkey(id, full_name, avatar_url)`)
      .eq('milestone_id', milestoneId)
      .is('parent_id', null)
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
      .from('workspace_members').select('id')
      .eq('workspace_id', workspaceId).eq('user_id', user.id)
      .in('status', ['active', 'joined']).maybeSingle()
    if (!membership) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { content, parent_id } = await req.json()
    if (!content?.trim()) return NextResponse.json({ error: 'Content required' }, { status: 400 })

    const { data, error } = await supabase
      .from('milestone_comments')
      .insert({
        milestone_id: milestoneId,
        author_id: user.id,
        content: content.trim(),
        parent_id: parent_id ?? null
      })
      .select(`*, author:users!milestone_comments_author_id_fkey(id, full_name, avatar_url)`)
      .single()

    if (error) throw error
    return NextResponse.json(data, { status: 201 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
