import { createAdminClient } from '@/lib/supabase/server'
import { isWithinOneHourBeforeEvent, sendEventReminderToAllMembers } from './eventReminderNotifications'

export async function processDueEventReminders(workspaceId?: string): Promise<number> {
  const adminClient = await createAdminClient()
  const now = Date.now()
  const nowIso = new Date(now).toISOString()

  let query = adminClient
    .from('meeting_events')
    .select('id, workspace_id, title, starts_at, created_by')
    .not('reminders_enabled_at', 'is', null)
    .is('reminder_sent_at', null)
    .gt('starts_at', nowIso)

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
    if (!isWithinOneHourBeforeEvent(event.starts_at, now)) continue

    const result = await sendEventReminderToAllMembers(
      adminClient,
      event,
      event.created_by || '',
    )

    if (result.ok) {
      sent++
    }
  }

  return sent
}
