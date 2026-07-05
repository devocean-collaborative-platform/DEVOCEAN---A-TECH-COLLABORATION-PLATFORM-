import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest } from 'next/server'

type Params = { params: Promise<{ eventId: string }> }

const ONE_HOUR_MS = 60 * 60 * 1000

async function sendEventReminderNotifications(
  adminClient: Awaited<ReturnType<typeof createAdminClient>>,
  event: { id: string; workspace_id: string; title: string; starts_at: string },
  senderId: string,
) {
  const { data: members } = await adminClient
    .from('workspace_members')
    .select('user_id')
    .eq('workspace_id', event.workspace_id)
    .eq('status', 'active')

  if (!members?.length) return

  const start = new Date(event.starts_at)
  const timeLabel = start.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  const notifications = members.map((m: { user_id: string }) => ({
    user_id: m.user_id,
    sender_id: senderId,
    type: 'event_reminder',
    message: `Reminder: "${event.title}" starts at ${timeLabel} (in about 1 hour).`,
    reference_id: event.id,
    reference_type: 'meeting_event',
    action_data: { workspace_id: event.workspace_id, event_id: event.id },
  }))

  await adminClient.from('notifications').insert(notifications)
  await adminClient
    .from('meeting_events')
    .update({ reminder_sent_at: new Date().toISOString() })
    .eq('id', event.id)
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

    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', event.workspace_id)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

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
      .select('id, workspace_id, title, starts_at, reminders_enabled_at, reminder_sent_at')
      .eq('id', eventId)
      .single()

    if (eventError || !event) {
      return Response.json({ error: 'Event not found' }, { status: 404 })
    }

    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', event.workspace_id)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!membership) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    if (event.reminders_enabled_at && !event.reminder_sent_at) {
      return Response.json({ success: true, alreadyEnabled: true })
    }

    if (event.reminder_sent_at) {
      return Response.json({ success: true, alreadySent: true })
    }

    const now = Date.now()
    const startsAt = new Date(event.starts_at).getTime()
    const msUntilStart = startsAt - now

    await adminClient
      .from('meeting_events')
      .update({ reminders_enabled_at: new Date().toISOString() })
      .eq('id', eventId)

    // Event starts within the next hour — notify all members immediately
    if (msUntilStart > 0 && msUntilStart <= ONE_HOUR_MS) {
      await sendEventReminderNotifications(adminClient, event, supabaseUserId)
      return Response.json({ success: true, sentImmediately: true })
    }

    if (msUntilStart <= 0) {
      return Response.json({ error: 'This event has already started or passed.' }, { status: 400 })
    }

    return Response.json({ success: true, scheduled: true })
  } catch (err: unknown) {
    console.error('[event/reminders/POST] Error:', err)
    const message = err instanceof Error ? err.message : 'Internal server error'
    return Response.json({ error: message }, { status: 500 })
  }
}
