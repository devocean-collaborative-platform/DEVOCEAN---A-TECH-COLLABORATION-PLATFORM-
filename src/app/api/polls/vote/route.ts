import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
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

    const supabase = await createClient()
    const adminClient = await createAdminClient()

    // 1. Resolve User
    const { data: currentUser } = await supabase.from('users').select('id').eq('clerk_id', clerkId).single()
    if (!currentUser) return Response.json({ error: 'User not found' }, { status: 404 })

    // 2. Clear existing responses if allow_multiple is false (simplification for v1)
    // The UNIQUE constraint in DB (poll_id, option_id, user_id) allows one vote per option.
    // To implement "one vote per poll total", we delete others from this poll_id for this user.
    
    await adminClient
      .from('poll_responses')
      .delete()
      .eq('poll_id', poll_id)
      .eq('user_id', currentUser.id)

    // 3. Insert new response
    const { data: vote, error: voteError } = await adminClient
      .from('poll_responses')
      .insert({
        poll_id,
        option_id,
        user_id: currentUser.id
      } as never)
      .select('id')
      .single()

    if (voteError) return Response.json({ error: 'Failed to cast vote' }, { status: 500 })

    return Response.json({ success: true, vote_id: vote.id }, { status: 200 })
  } catch (err) {
    console.error('[poll/vote] Error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

