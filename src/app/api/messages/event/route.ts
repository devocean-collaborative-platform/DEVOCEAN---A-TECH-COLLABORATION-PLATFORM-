import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse, getSupabaseUserId } from '@/lib/auth'
import { EventSchema } from '@/lib/validations/message.schema'
import type { NextRequest } from 'next/server'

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
      workspace_id, 
      title, 
      description, 
      starts_at, 
      ends_at, 
      location,
      optional_message
    } = result.data

    const supabase = await createClient()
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
    const { data: event, error: eventError } = await adminClient
      .from('meeting_events')
      .insert({
        message_id: newMessage.id,
        workspace_id,
        title, // Encrypted
        description, // Encrypted
        starts_at,
        ends_at,
        location
      } as never)
      .select('*')
      .single()

    if (eventError || !event) {
      console.error('[event/create] Event insert error:', eventError)
      return Response.json({ error: 'Event creation failed', details: eventError }, { status: 500 })
    }

    return Response.json({ message: newMessage, event: event }, { status: 200 })
  } catch (err: any) {
    console.error('[event/create] Unexpected error:', err)
    return Response.json({ error: 'Internal server error', message: err.message }, { status: 500 })
  }
}

