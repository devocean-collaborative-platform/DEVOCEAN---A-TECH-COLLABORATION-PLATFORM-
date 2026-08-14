import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse, getSupabaseUserId } from '@/lib/auth'
import * as z from 'zod'
import type { NextRequest } from 'next/server'

const VoteSchema = z.object({
  poll_id: z.string().uuid(),
  option_id: z.string().uuid(),
})

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const body = await request.json()
    const result = VoteSchema.safeParse(body)
    if (!result.success) return Response.json({ error: 'Invalid vote data' }, { status: 400 })

    const { poll_id, option_id } = result.data

    const adminClient = await createAdminClient()

    // 1. Resolve User
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    // 2. Verify the poll exists and get workspace_id (needed for broadcast channel)
    const { data: poll } = await adminClient
      .from('polls')
      .select('id, workspace_id')
      .eq('id', poll_id)
      .maybeSingle()

    if (!poll) return Response.json({ error: 'Poll not found' }, { status: 404 })

    // 3. Clear existing vote for this user on this poll (one vote per poll)
    await adminClient
      .from('poll_responses')
      .delete()
      .eq('poll_id', poll_id)
      .eq('user_id', supabaseUserId)

    // 4. Insert the new vote
    const { data: vote, error: voteError } = await adminClient
      .from('poll_responses')
      .insert({
        poll_id,
        option_id,
        user_id: supabaseUserId
      } as never)
      .select('id, poll_id, option_id, user_id, created_at')
      .single()

    if (voteError) return Response.json({ error: 'Failed to cast vote' }, { status: 500 })

    // 5. Fetch ALL current responses for this poll (the full updated snapshot)
    const { data: allResponses } = await adminClient
      .from('poll_responses')
      .select('id, poll_id, option_id, user_id, created_at')
      .eq('poll_id', poll_id)

    // 6. Broadcast the full updated responses snapshot to all workspace members.
    //    The channel name MUST match the one used in useWorkspaceRealtime (`workspace:${workspaceId}`)
    //    so that all connected clients receive this broadcast event instantly.
    //    The postgres_changes listener we added is the primary real-time mechanism;
    //    this broadcast serves as a fast-path fallback that carries the full snapshot.
    try {
      const broadcastClient = await createAdminClient()
      await new Promise((resolve) => {
        const channel = broadcastClient.channel(`workspace:${poll.workspace_id}`)
        channel.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.send({
              type: 'broadcast',
              event: 'poll_vote_update',
              payload: {
                poll_id,
                workspace_id: poll.workspace_id,
                responses: allResponses ?? [],
              },
            })
            await broadcastClient.removeChannel(channel)
            resolve(true)
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            resolve(false)
          }
        })
      })
    } catch (broadcastErr) {
      console.warn('[poll/vote] Broadcast failed (non-fatal):', broadcastErr)
    }

    return Response.json({ success: true, vote_id: vote.id }, { status: 200 })
  } catch (err) {
    console.error('[poll/vote] Error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
