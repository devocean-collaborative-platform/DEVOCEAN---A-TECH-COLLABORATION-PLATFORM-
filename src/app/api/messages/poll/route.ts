import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse, getSupabaseUserId } from '@/lib/auth'
import { PollSchema } from '@/lib/validations/message.schema'
import type { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const body = await request.json()
    const result = PollSchema.safeParse(body)
    if (!result.success) {
      return Response.json({ error: 'Validation failed', details: result.error.flatten() }, { status: 400 })
    }

    const { workspace_id, question, options, expires_at, allow_multiple } = result.data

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
      return Response.json({ error: 'Forbidden', message: 'Only workspace authorities can create polls.' }, { status: 403 })
    }

    // 3. Create Message (Encrypted placeholder for question)
    const { data: newMessage, error: msgError } = await adminClient
      .from('messages')
      .insert({
        id: result.data.message_id ?? undefined,
        workspace_id,
        sender_id: supabaseUserId,
        content: question, // Base64 Ciphertext
        is_encrypted: true,
        message_type: 'poll'
      } as never)
      .select('id, workspace_id, sender_id, content, is_encrypted, message_type, created_at')
      .single()

    if (msgError || !newMessage) return Response.json({ error: 'Failed to create poll message' }, { status: 500 })

    // 4. Create Poll
    const { data: poll, error: pollError } = await adminClient
      .from('polls')
      .insert({
        message_id: newMessage.id,
        workspace_id,
        question,
        expires_at,
        allow_multiple
      } as never)
      .select('id, message_id, workspace_id, question, expires_at, allow_multiple, created_at')
      .single()

    if (pollError || !poll) {
      // Cleanup? (Optionally delete message if poll fails)
      return Response.json({ error: 'Failed to create poll record' }, { status: 500 })
    }

    // 5. Create Options (Encrypted)
    const optionPayloads = options.map(opt => ({
      poll_id: poll.id,
      option_text: opt
    }))

    const { data: createdOptions, error: optionsError } = await adminClient
      .from('poll_options')
      .insert(optionPayloads as never)
      .select('*')

    if (optionsError || !createdOptions) return Response.json({ error: 'Failed to create poll options' }, { status: 500 })

    return Response.json({ 
      message: newMessage, 
      poll: poll, 
      options: createdOptions 
    }, { status: 200 })
  } catch (err) {
    console.error('[poll/create] Error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

