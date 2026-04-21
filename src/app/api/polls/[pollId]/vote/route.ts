import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest } from 'next/server'

type Params = { params: Promise<{ pollId: string }> }

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { pollId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const { optionId } = await request.json()

    if (!optionId) {
      return Response.json({ error: 'optionId is required' }, { status: 400 })
    }

    const adminClient = await createAdminClient()

    // 1. Check if poll exists and user is a member (using adminClient)
    const { data: poll, error: pollError } = await adminClient
      .from('polls')
      .select('id, workspace_id, allow_multiple, expires_at')
      .eq('id', pollId)
      .single()

    if (pollError || !poll) {
      return Response.json({ error: 'Poll not found' }, { status: 404 })
    }

    if (poll.expires_at && new Date(poll.expires_at) < new Date()) {
      return Response.json({ error: 'Poll has expired' }, { status: 400 })
    }

    // Membership check handled manually since we use adminClient
    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', poll.workspace_id)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!membership) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    // 2. Handle vote
    if (!poll.allow_multiple) {
      // Remove existing votes for this poll by this user
      await adminClient
        .from('poll_responses')
        .delete()
        .eq('poll_id', pollId)
        .eq('user_id', supabaseUserId)
    }

    // Toggle logic: if already voted for THIS option, remove it. Otherwise, add it.
    const { data: existingVote } = await adminClient
      .from('poll_responses')
      .select('id')
      .eq('poll_id', pollId)
      .eq('option_id', optionId)
      .eq('user_id', supabaseUserId)
      .maybeSingle()

    if (existingVote) {
      await adminClient
        .from('poll_responses')
        .delete()
        .eq('id', existingVote.id)
      
      return Response.json({ success: true, action: 'removed' })
    } else {
      const { error: insertError } = await adminClient
        .from('poll_responses')
        .insert({
          poll_id: pollId,
          option_id: optionId,
          user_id: supabaseUserId
        })

      if (insertError) throw insertError
      return Response.json({ success: true, action: 'added' })
    }

  } catch (err: any) {
    console.error('[poll/vote/POST] Error:', err)
    return Response.json({ error: err.message || 'Internal server error' }, { status: 500 })
  }
}
