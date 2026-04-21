import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest } from 'next/server'

type Params = { params: Promise<{ eventId: string }> }

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { eventId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const { status } = await request.json()

    if (!['attending', 'declined', 'interested', 'pending'].includes(status)) {
      return Response.json({ error: 'Invalid status' }, { status: 400 })
    }

    const adminClient = await createAdminClient()

    // 1. Check if event exists (using adminClient)
    const { data: event, error: eventError } = await adminClient
      .from('meeting_events')
      .select('id, workspace_id')
      .eq('id', eventId)
      .single()

    if (eventError || !event) {
      return Response.json({ error: 'Event not found' }, { status: 404 })
    }

    // 2. Membership check (using adminClient)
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

    // 3. Upsert RSVP (using adminClient)
    const { error: upsertError } = await adminClient
      .from('event_responses')
      .upsert({
        event_id: eventId,
        user_id: supabaseUserId,
        status,
        updated_at: new Date().toISOString()
      }, { onConflict: 'event_id, user_id' })

    if (upsertError) throw upsertError

    return Response.json({ success: true })
  } catch (err: any) {
    console.error('[event/rsvp/POST] Error:', err)
    return Response.json({ error: err.message || 'Internal server error' }, { status: 500 })
  }
}
