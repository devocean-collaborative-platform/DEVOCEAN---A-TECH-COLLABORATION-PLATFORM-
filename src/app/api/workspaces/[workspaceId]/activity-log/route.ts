import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/workspaces/[workspaceId]/activity-log
//
// Returns the activity log for a workspace:
//  - owner name
//  - team created date
//  - list of member join / leave / removal / ownership-transfer events
//
// Only workspace members can view the log.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const { workspaceId } = await params
    const supabase = await createAdminClient()

    // ── Verify membership ────────────────────────────────────────────────────
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!membership) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    // ── Fetch workspace basics ────────────────────────────────────────────────
    const { data: workspace, error: wsError } = await supabase
      .from('workspaces')
      .select('id, name, created_at, created_by')
      .eq('id', workspaceId)
      .single()

    if (wsError || !workspace) {
      return Response.json({ error: 'Workspace not found' }, { status: 404 })
    }

    // ── Fetch owner info ─────────────────────────────────────────────────────
    const { data: ownerMem } = await supabase
      .from('workspace_members')
      .select('users:user_id(id, full_name, avatar_url)')
      .eq('workspace_id', workspaceId)
      .eq('role', 'owner')
      .maybeSingle()

    const ownerUser = (ownerMem?.users as any)
    const ownerName: string = ownerUser?.full_name ?? 'Unknown'

    // ── Fetch activity from the new table ────────────────────────────────────
    const { data: activityRows, error: activityError } = await (supabase
      .from('workspace_activity' as any) as any)
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(100)

    if (activityError) {
      console.error('[activity-log] Fetch error:', activityError)
      return Response.json({ error: 'Failed to fetch activity' }, { status: 500 })
    }

    const events = (activityRows ?? []).map((row: any) => ({
      id: row.id,
      type: row.type,
      user_name: row.user_name,
      user_avatar: row.user_avatar,
      at: row.created_at,
      by_name: row.metadata?.by_name || undefined,
    }))

    return Response.json({
      owner_name: ownerName,
      created_at: workspace.created_at,
      events,
    })
  } catch (err: any) {
    console.error('[activity-log] error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
