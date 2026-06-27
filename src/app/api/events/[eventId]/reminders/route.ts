import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest } from 'next/server'
import { isWithinOneHourBeforeEvent, sendEventReminderToAllMembers } from '@/lib/events/eventReminderNotifications'

type Params = { params: Promise<{ eventId: string }> }

const MEMBER_STATUSES = ['active', 'joined'] as const

async function assertWorkspaceMember(
  adminClient: Awaited<ReturnType<typeof createAdminClient>>,
  workspaceId: string,
  userId: string,
) {
  const { data: membership } = await adminClient
    .from('workspace_members')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .in('status', [...MEMBER_STATUSES])
    .maybeSingle()

  return membership
}

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const { eventId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const adminClient = await createAdminClient()

    const { data: event, error: eventError } = await adminClient
      .from('meeting_events')
      .select('id, workspace_id, reminders_enabled_at, reminder_sent_at')
      .eq('id', eventId)
      .single()

    if (eventError || !event) {
      return Response.json({ error: 'Event not found' }, { status: 404 })
    }

    const membership = await assertWorkspaceMember(adminClient, event.workspace_id, supabaseUserId)
    if (!membership) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    return Response.json({
      reminders_enabled_at: event.reminders_enabled_at,
      reminder_sent_at: event.reminder_sent_at,
    })
  } catch (err: unknown) {
    console.error('[event/reminders/GET] Error:', err)
    const message = err instanceof Error ? err.message : 'Internal server error'
    return Response.json({ error: message }, { status: 500 })
  }
}

export async function POST(_request: NextRequest, { params }: Params) {
  try {
    const { eventId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const adminClient = await createAdminClient()

    const { data: event, error: eventError } = await adminClient
      .from('meeting_events')
      .select('id, workspace_id, title, starts_at, reminders_enabled_at, reminder_sent_at, created_by')
      .eq('id', eventId)
      .single()

    if (eventError || !event) {
      return Response.json({ error: 'Event not found' }, { status: 404 })
    }

    const membership = await assertWorkspaceMember(adminClient, event.workspace_id, supabaseUserId)
    if (!membership) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (event.reminder_sent_at) {
      return Response.json({ success: true, alreadySent: true })
    }

    if (event.reminders_enabled_at && !event.reminder_sent_at) {
      if (isWithinOneHourBeforeEvent(event.starts_at)) {
        const result = await sendEventReminderToAllMembers(adminClient, event, supabaseUserId)
        if (!result.ok) {
          return Response.json({ error: result.error || 'Failed to send reminders' }, { status: 500 })
        }
        return Response.json({ success: true, sentImmediately: true, memberCount: result.memberCount })
      }
      return Response.json({ success: true, alreadyEnabled: true })
    }

    const now = Date.now()
    const startsAt = new Date(event.starts_at).getTime()
    const msUntilStart = startsAt - now

    if (msUntilStart <= 0) {
      return Response.json({ error: 'This event has already started or passed.' }, { status: 400 })
    }

    await adminClient
      .from('meeting_events')
      .update({ reminders_enabled_at: new Date().toISOString() })
      .eq('id', eventId)

    if (isWithinOneHourBeforeEvent(event.starts_at, now)) {
      const result = await sendEventReminderToAllMembers(adminClient, event, supabaseUserId)
      if (!result.ok) {
        await adminClient
          .from('meeting_events')
          .update({ reminders_enabled_at: null })
          .eq('id', eventId)
        return Response.json({ error: result.error || 'Failed to send reminders' }, { status: 500 })
      }
      return Response.json({ success: true, sentImmediately: true, memberCount: result.memberCount })
    }

    return Response.json({ success: true, scheduled: true })
  } catch (err: unknown) {
    console.error('[event/reminders/POST] Error:', err)
    const message = err instanceof Error ? err.message : 'Internal server error'
    return Response.json({ error: message }, { status: 500 })
  }
}
