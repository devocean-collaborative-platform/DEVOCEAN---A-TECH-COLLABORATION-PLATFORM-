import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { PollSchema } from '@/lib/validations/message.schema'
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
      question, 
      options, 
      allow_multiple, 
      expires_at 
    } = PollSchema.parse({ ...body, workspace_id: workspaceId })

    const adminClient = await createAdminClient()

    // 1. Verify owner role (using adminClient to ensure access)
    const { data: membership, error: memberError } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!membership || (membership.role !== 'owner' && membership.role !== 'admin' && membership.role !== 'lead')) {
      return Response.json({ error: 'Only owners and admins can create polls' }, { status: 403 })
    }

    // 2. Create message
    const { data: message, error: messageError } = await adminClient
      .from('messages')
      .insert({
        workspace_id: workspaceId,
        sender_id: supabaseUserId,
        content: question,
        message_type: 'poll',
        is_encrypted: true,
      })
      .select()
      .single()

    if (messageError) throw messageError

    // 3. Create poll
    const { data: poll, error: pollError } = await adminClient
      .from('polls')
      .insert({
        message_id: message.id,
        workspace_id: workspaceId,
        created_by: supabaseUserId,
        question: question,
        allow_multiple: allow_multiple || false,
        expires_at: expires_at || null,
      })
      .select()
      .single()

    if (pollError) throw pollError

    // 4. Create options
    const optionsToInsert = options.map((opt: string) => ({
      poll_id: poll.id,
      option_text: opt,
    }))

    const { error: optionsError } = await adminClient
      .from('poll_options')
      .insert(optionsToInsert)

    if (optionsError) throw optionsError

    return Response.json({ success: true, messageId: message.id, pollId: poll.id })
  } catch (err: any) {
    console.error('[poll/POST] Error:', err)
    return Response.json({ error: err.message || 'Internal server error' }, { status: 500 })
  }
}
