import { createAdminClient } from '@/lib/supabase/server'

const ONE_HOUR_MS = 60 * 60 * 1000
const WINDOW_MS = 10 * 60 * 1000

export async function processDueEventReminders(workspaceId?: string): Promise<number> {
  const adminClient = await createAdminClient()
  const now = Date.now()
  const windowStart = new Date(now + ONE_HOUR_MS - WINDOW_MS / 2).toISOString()
  const windowEnd = new Date(now + ONE_HOUR_MS + WINDOW_MS / 2).toISOString()

  let query = adminClient
    .from('meeting_events')
    .select('id, workspace_id, title, starts_at, created_by')
    .not('reminders_enabled_at', 'is', null)
    .is('reminder_sent_at', null)
    .gte('starts_at', windowStart)
    .lte('starts_at', windowEnd)

  if (workspaceId) {
    query = query.eq('workspace_id', workspaceId)
  }

  const { data: events, error } = await query
  if (error) {
    console.error('[processDueEventReminders] query error:', error)
    return 0
  }

  let sent = 0

  for (const event of events ?? []) {
    const { data: members } = await adminClient
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', event.workspace_id)
      .eq('status', 'active')

    if (!members?.length) continue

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
      sender_id: event.created_by,
      type: 'event_reminder',
      message: `Reminder: "${event.title}" starts at ${timeLabel} (in about 1 hour).`,
      reference_id: event.id,
      reference_type: 'meeting_event',
      action_data: { workspace_id: event.workspace_id, event_id: event.id },
    }))

    const { error: notifError } = await adminClient.from('notifications').insert(notifications)
    if (notifError) {
      console.error('[processDueEventReminders] notification error:', notifError)
      continue
    }

    await adminClient
      .from('meeting_events')
      .update({ reminder_sent_at: new Date().toISOString() })
      .eq('id', event.id)

    sent++
  }

  return sent
}
