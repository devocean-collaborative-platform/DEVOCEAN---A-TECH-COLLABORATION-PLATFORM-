import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse, getSupabaseUserId } from '@/lib/auth'
import { EventSchema } from '@/lib/validations/message.schema'
import type { NextRequest } from 'next/server'

const ONE_HOUR_MS = 60 * 60 * 1000


export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const body = await request.json()
    const result = EventSchema.safeParse(body)
    if (!result.success) {
      return Response.json({ error: 'Validation failed', details: result.error.flatten() }, { status: 400 })
    }

    const { 
      event_id,
      workspace_id, 
      title, 
      description, 
      starts_at, 
      ends_at, 
      location,
      optional_message
    } = result.data

    const adminClient = await createAdminClient()

    // 1. Resolve User
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    // 2. Verify Owner
    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspace_id)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .single()

    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin' && membership.role !== 'lead')) {
      return Response.json({ error: 'Forbidden', message: 'Only workspace authorities can create events.' }, { status: 403 })
    }

    // 3. Create Message
    // Event title is stored in 'content' (encrypted) for the message stream
    const { data: newMessage, error: msgError } = await adminClient
      .from('messages')
      .insert({
        id: result.data.message_id ?? undefined,
        workspace_id,
        sender_id: supabaseUserId,
        content: title, // Base64 Ciphertext
        is_encrypted: true,
        message_type: 'event'
      } as never)
      .select('*')
      .single()

    if (msgError || !newMessage) {
      console.error('[event/create] Message insert error:', msgError)
      return Response.json({ error: 'Failed to create message', details: msgError }, { status: 500 })
    }

    // 4. Create Meeting Event
    // reminders_enabled_at is set automatically so the cron job picks it up
    // and sends notifications to all members 1 hour before the event.
    // event_id (client-generated) is used so the client-side optimistic ID
    // matches the DB row — allowing Add to Reminders to work without a refresh.
    const { data: event, error: eventError } = await adminClient
      .from('meeting_events')
      .insert({
        ...(event_id ? { id: event_id } : {}),
        message_id: newMessage.id,
        workspace_id,
        title, // Encrypted
        description, // Encrypted
        starts_at,
        ends_at,
        location,
        reminders_enabled_at: new Date().toISOString()
      } as never)
      .select('*')
      .single()

    if (eventError || !event) {
      console.error('[event/create] Event insert error:', eventError)
      return Response.json({ error: 'Event creation failed', details: eventError }, { status: 500 })
    }

    // 5. If the event starts within the next hour, notify all members immediately
    //    so they aren't left waiting for the hourly cron.
    const msUntilStart = new Date(starts_at).getTime() - Date.now()
    if (msUntilStart > 0 && msUntilStart <= ONE_HOUR_MS) {
      const { data: members } = await adminClient
        .from('workspace_members')
        .select('user_id')
        .eq('workspace_id', workspace_id)
        .eq('status', 'active')

      if (members?.length) {
        const start = new Date(starts_at)
        const timeLabel = start.toLocaleString(undefined, {
          weekday: 'short', month: 'short', day: 'numeric',
          hour: '2-digit', minute: '2-digit',
        })
        const notifications = members.map((m: { user_id: string }) => ({
          user_id: m.user_id,
          sender_id: supabaseUserId,
          type: 'event_reminder',
          message: `Reminder: "${title}" starts at ${timeLabel} (in about 1 hour).`,
          reference_id: event.id,
          reference_type: 'meeting_event',
          action_data: { workspace_id, event_id: event.id },
        }))
        await adminClient.from('notifications').insert(notifications)
        await adminClient
          .from('meeting_events')
          .update({ reminder_sent_at: new Date().toISOString() })
          .eq('id', event.id)
      }
    }

    return Response.json({ message: newMessage, event: event }, { status: 200 })
  } catch (err: any) {
    console.error('[event/create] Unexpected error:', err)
    return Response.json({ error: 'Internal server error', message: err.message }, { status: 500 })
  }
}

