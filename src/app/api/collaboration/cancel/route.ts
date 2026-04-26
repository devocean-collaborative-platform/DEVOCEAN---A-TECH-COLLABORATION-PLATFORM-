import { auth } from '@clerk/nextjs/server'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/collaboration/cancel
//
// Allows the SENDER to cancel a pending collaboration request they sent.
//
// Guard sequence:
//   1. Clerk auth            → 401 if no session
//   2. Rate limit            → 429
//   3. Zod body validation   → 400
//   4. Fetch request         → 404 if not found
//   5. Ownership guard       → 403 if caller is NOT the sender
//   6. Status guard          → 409 if request is not pending
//
// On success:
//   a. UPDATE status → 'cancelled'
//   b. INSERT notification to receiver (optional, best-effort)
//   c. Return { request_id, status: 'cancelled' }
// ─────────────────────────────────────────────────────────────────────────────

const CancelSchema = z.object({
  request_id: z
    .string({ message: 'request_id is required' })
    .uuid('request_id must be a valid UUID'),
})

export async function POST(request: NextRequest) {
  try {
    // ── 1. Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── 2. Rate limit ────────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    // ── 3. Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = CancelSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 },
      )
    }

    const { request_id } = parsed.data

    // ── Resolve Supabase user ─────────────────────────────────────────────────
    const callerId = await getSupabaseUserId(clerkId)
    if (!callerId) {
      return Response.json({ error: 'Authenticated user not found' }, { status: 404 })
    }

    const supabase = await createClient()

    // ── 4. Fetch the collaboration request ───────────────────────────────────
    const { data: collabRequest, error: fetchError } = await supabase
      .from('collaboration_requests')
      .select('id, sender_id, receiver_id, status')
      .eq('id', request_id)
      .single()

    if (fetchError || !collabRequest) {
      return Response.json(
        { error: 'Not found', message: 'Collaboration request not found.' },
        { status: 404 },
      )
    }

    // ── 5. Ownership guard — only the SENDER may cancel ──────────────────────
    if (collabRequest.sender_id !== callerId) {
      return Response.json(
        {
          error: 'Forbidden',
          message: 'Only the sender of a collaboration request can cancel it.',
        },
        { status: 403 },
      )
    }

    // ── 6. Status guard — only pending requests can be cancelled ─────────────
    if (collabRequest.status !== 'pending') {
      return Response.json(
        {
          error: 'Conflict',
          message: `This request cannot be cancelled — current status is '${collabRequest.status}'.`,
          current_status: collabRequest.status,
        },
        { status: 409 },
      )
    }

    // ── a. UPDATE status → 'cancelled' ───────────────────────────────────────
    const { error: updateError } = await supabase
      .from('collaboration_requests')
      .update({ status: 'cancelled' })
      .eq('id', request_id)
      .eq('status', 'pending') // optimistic concurrency guard

    if (updateError) {
      console.error('[collab/cancel] UPDATE error:', updateError)
      return Response.json({ error: updateError.message }, { status: 500 })
    }

    // ── b. Notify receiver (best-effort) ─────────────────────────────────────
    const { data: senderUser } = await supabase
      .from('users')
      .select('full_name')
      .eq('id', callerId)
      .single()

    const senderName = senderUser?.full_name ?? 'Someone'

    void supabase
      .from('notifications')
      .insert({
        user_id: collabRequest.receiver_id,
        type: 'collab_cancelled',
        reference_id: request_id,
        reference_type: 'collaboration_requests',
        message: `${senderName} cancelled their collaboration request.`,
      })
      .then(({ error }) => {
        if (error) console.warn('[collab/cancel] notification INSERT warn:', error)
      })

    // ── c. Respond ───────────────────────────────────────────────────────────
    return Response.json({ request_id, status: 'cancelled' }, { status: 200 })
  } catch (err) {
    console.error('[collab/cancel] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

