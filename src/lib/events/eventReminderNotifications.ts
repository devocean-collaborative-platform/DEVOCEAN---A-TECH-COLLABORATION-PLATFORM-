import type { SupabaseClient } from '@supabase/supabase-js'

const ONE_HOUR_MS = 60 * 60 * 1000

export const EVENT_REMINDER_HEADLINE = 'EVENT STARTING SOON'

export function buildEventReminderMessage(title: string, startsAt: string, workspaceName?: string): string {
  const start = new Date(startsAt)
  const timeLabel = start.toLocaleString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  const teamPart = workspaceName ? ` in ${workspaceName}` : ''
  return `📅 An upcoming team event${teamPart} starts at ${timeLabel}. Make sure to attend.`
}

export function buildEventReminderTitle(title: string, workspaceName?: string): string {
  const teamPart = workspaceName ? ` — ${workspaceName}` : ''
  return `Event Reminder${teamPart}: ${title}`
}

export function isWithinOneHourBeforeEvent(startsAt: string, nowMs = Date.now()): boolean {
  const msUntilStart = new Date(startsAt).getTime() - nowMs
  return msUntilStart > 0 && msUntilStart <= ONE_HOUR_MS
}

async function getWorkspaceMemberIds(
  adminClient: SupabaseClient,
  workspaceId: string,
): Promise<string[]> {
  const { data: members } = await adminClient
    .from('workspace_members')
    .select('user_id')
    .eq('workspace_id', workspaceId)
    .in('status', ['active', 'joined'])

  return (members ?? []).map((m: { user_id: string }) => m.user_id)
}

async function getWorkspaceName(adminClient: SupabaseClient, workspaceId: string): Promise<string> {
  const { data } = await adminClient
    .from('workspaces')
    .select('name')
    .eq('id', workspaceId)
    .single()
  return data?.name || 'Your Team'
}

async function insertEventReminderNotifications(
  adminClient: SupabaseClient,
  event: { id: string; workspace_id: string; title: string; starts_at: string },
  senderId?: string,
  workspaceName?: string,
): Promise<{ ok: boolean; error?: string }> {
  const message = buildEventReminderMessage(event.title, event.starts_at, workspaceName)
  const actionData = {
    workspace_id: event.workspace_id,
    event_id: event.id,
    event_title: event.title,
    starts_at: event.starts_at,
    workspace_name: workspaceName,
    is_event_reminder: true,
  }

  const { data: members, error: membersError } = await adminClient
    .from('workspace_members')
    .select('user_id')
    .eq('workspace_id', event.workspace_id)
    .in('status', ['active', 'joined'])

  if (membersError || !members || members.length === 0) {
    return { ok: false, error: 'No active members found' }
  }

  const memberIds = members.map((m) => m.user_id)
  
  const baseRows = memberIds.map((userId) => ({
    user_id: userId,
    sender_id: senderId || memberIds[0],
    message,
    reference_id: event.id,
    reference_type: 'meeting_event',
    action_data: actionData,
  }))

  const { error: primaryError } = await adminClient.from('notifications').insert(
    baseRows.map((row) => ({ ...row, type: 'event_reminder' })),
  )

  if (!primaryError) return { ok: true }

  console.warn('[eventReminder] event_reminder type rejected, falling back to team_message:', primaryError.message)

  const { error: fallbackError } = await adminClient.from('notifications').insert(
    baseRows.map((row) => ({
      ...row,
      type: 'team_message',
      reference_type: 'workspace',
      action_data: { ...actionData, workspace_id: event.workspace_id },
    })),
  )

  if (fallbackError) {
    console.error('[eventReminder] fallback insert failed:', fallbackError)
    return { ok: false, error: fallbackError.message }
  }

  return { ok: true }
}

export async function sendEventReminderToAllMembers(
  adminClient: SupabaseClient,
  event: { id: string; workspace_id: string; title: string; starts_at: string },
  senderId?: string,
): Promise<{ ok: boolean; error?: string; memberCount?: number }> {
  const [memberIds, workspaceName] = await Promise.all([
    getWorkspaceMemberIds(adminClient, event.workspace_id),
    getWorkspaceName(adminClient, event.workspace_id),
  ])

  if (!memberIds.length) {
    return { ok: false, error: 'No active team members found', memberCount: 0 }
  }

  const result = await insertEventReminderNotifications(
    adminClient,
    event,
    senderId,
    workspaceName,
  )

  if (!result.ok) return { ...result, memberCount: memberIds.length }

  await adminClient
    .from('meeting_events')
    .update({ reminder_sent_at: new Date().toISOString() })
    .eq('id', event.id)

  return { ok: true, memberCount: memberIds.length }
}
