import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { EventSchema } from '@/lib/validations/message.schema'
import { NextRequest } from 'next/server'

type Params = { params: Promise<{ workspaceId: string }> }

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const body = await request.json()
    
    // Validate using central schema
    const { 
      title, 
      description, 
      starts_at, 
      ends_at, 
      location 
    } = EventSchema.parse({ ...body, workspace_id: workspaceId })

    const adminClient = await createAdminClient()

    // 1. Verify owner role (using adminClient)
    const { data: membership, error: memberError } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin' && membership.role !== 'lead')) {
      return Response.json({ error: 'Only owners and admins can create events' }, { status: 403 })
    }

    // 2. Create message
    const { data: message, error: messageError } = await adminClient
      .from('messages')
      .insert({
        workspace_id: workspaceId,
        sender_id: supabaseUserId,
        content: title,
        message_type: 'event',
        is_encrypted: true,
      })
      .select()
      .single()

    if (messageError) throw messageError

    // 3. Create event
    const { data: event, error: eventError } = await adminClient
      .from('meeting_events')
      .insert({
        message_id: message.id,
        workspace_id: workspaceId,
        created_by: supabaseUserId,
        title,
        description,
        starts_at,
        ends_at: ends_at || null,
        location,
      })
      .select()
      .single()

    if (eventError) throw eventError

    return Response.json({ success: true, messageId: message.id, eventId: event.id })
  } catch (err: any) {
    console.error('[event/POST] Error:', err)
    return Response.json({ error: err.message || 'Internal server error' }, { status: 500 })
  }
}
