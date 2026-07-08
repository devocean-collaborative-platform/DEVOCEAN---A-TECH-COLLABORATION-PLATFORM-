import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

type Params = { params: Promise<{ workspaceId: string }> }

// ─── Helper: verify active workspace membership ──────────────────────────────
async function verifyMember(workspaceId: string, userId: string) {
  const admin = await createAdminClient()
  const { data } = await admin
    .from('workspace_members')
    .select('id, role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle()
  return data // null → not a member
}

// ─── GET /api/workspaces/[workspaceId]/notifications ─────────────────────────
// Returns all workspace notifications + unread count for the requesting user.
// Unread = notifications created after user's last cleared_at timestamp.
//
// Response: { notifications: WsNotification[], unread_count: number }
// ─────────────────────────────────────────────────────────────────────────────
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const userId = await getSupabaseUserId(clerkId)
    if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    const member = await verifyMember(workspaceId, userId)
    if (!member) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const admin = await createAdminClient()

    // 1. Fetch this user's last cleared_at timestamp for this workspace
    const { data: readRecord } = await admin
      .from('workspace_notification_reads')
      .select('cleared_at')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .maybeSingle()

    const clearedAt: string | null = readRecord?.cleared_at ?? null

    // 2. Fetch all notifications for this workspace (newest first)
    //    Join actor's profile info
    const { data: notifications, error } = await admin
      .from('workspace_notifications')
      .select(`
        id,
        workspace_id,
        actor_id,
        type,
        title,
        body,
        metadata,
        reference_id,
        reference_type,
        created_at,
        actor:users!workspace_notifications_actor_id_fkey(
          id, full_name, avatar_url
        )
      `)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      console.error('[WS_NOTIF_GET] DB error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // 3. Compute unread count: notifications after last cleared_at
    const visibleNotifications = (notifications ?? []).filter((n) => {
      if (!clearedAt) return true // never cleared → all visible
      return new Date(n.created_at) > new Date(clearedAt)
    })

    return NextResponse.json({
      notifications: visibleNotifications,
      unread_count: visibleNotifications.length,
      cleared_at: clearedAt,
    })
  } catch (err: any) {
    console.error('[WS_NOTIF_GET] Exception:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── DELETE /api/workspaces/[workspaceId]/notifications ──────────────────────
// "Clear All" — upserts a read receipt with current timestamp for the user.
// Does NOT delete the notifications from the DB (they remain for other members).
// Each member has their own cleared_at timestamp.
// ─────────────────────────────────────────────────────────────────────────────
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const userId = await getSupabaseUserId(clerkId)
    if (!userId) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    const member = await verifyMember(workspaceId, userId)
    if (!member) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const admin = await createAdminClient()

    // Upsert read receipt — mark all current notifications as "seen"
    const { error } = await admin
      .from('workspace_notification_reads')
      .upsert(
        {
          workspace_id: workspaceId,
          user_id: userId,
          cleared_at: new Date().toISOString(),
        },
        { onConflict: 'workspace_id,user_id' }
      )

    if (error) {
      console.error('[WS_NOTIF_DELETE] DB error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (err: any) {
    console.error('[WS_NOTIF_DELETE] Exception:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── Exported helper: createWorkspaceNotification ────────────────────────────
// Called from other API routes (tasks, suggestions, legal, github, threads)
// to insert a notification record for all workspace members to see.
// ─────────────────────────────────────────────────────────────────────────────
export async function createWorkspaceNotification(payload: {
  workspaceId: string
  actorId: string
  type: string
  title: string
  body: string
  metadata?: Record<string, unknown>
  referenceId?: string
  referenceType?: string
}) {
  try {
    const admin = await createAdminClient()
    const { error } = await admin.from('workspace_notifications').insert({
      workspace_id:   payload.workspaceId,
      actor_id:       payload.actorId,
      type:           payload.type,
      title:          payload.title,
      body:           payload.body,
      metadata:       payload.metadata ?? {},
      reference_id:   payload.referenceId ?? null,
      reference_type: payload.referenceType ?? null,
    })
    if (error) {
      console.error('[createWorkspaceNotification] Insert error:', error)
    }
  } catch (err) {
    console.error('[createWorkspaceNotification] Exception:', err)
  }
}
