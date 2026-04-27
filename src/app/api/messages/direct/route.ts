import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkOnboarding, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const SendDirectMessageSchema = z.object({
  receiver_id: z.string().uuid(),
  message: z.string().min(1).max(400),
})

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Onboarding Check ──────────────────────────────────────────────────
    const onboardingResp = await checkOnboarding(clerkId)
    if (onboardingResp) return onboardingResp

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const result = SendDirectMessageSchema.safeParse(body)
    if (!result.success) {
      return Response.json(
        { error: 'Validation failed', details: result.error.flatten() },
        { status: 400 }
      )
    }

    const { receiver_id, message } = result.data
    const adminClient = await createAdminClient()

    // Resolve sender
    const { data: sender, error: senderError } = await adminClient
      .from('users')
      .select('id, full_name, avatar_url, primary_domain, username, is_suspended, is_banned, user_role')
      .eq('clerk_id', clerkId)
      .single()

    if (senderError || !sender) {
      return Response.json({ error: 'Sender profile not found' }, { status: 404 })
    }

    // Sender moderation check
    if (!!sender.is_suspended || !!sender.is_banned) {
      return Response.json(
        { error: 'Action restricted', message: 'Your account is currently suspended or banned.' },
        { status: 403 }
      )
    }

    if (receiver_id === sender.id) {
      return Response.json({ error: 'You cannot message yourself' }, { status: 400 })
    }

    // Rate limit
    const rateLimitResp = await checkRateLimit(ratelimit, sender.id)
    if (rateLimitResp) return rateLimitResp

    // Resolve receiver (just to ensure they exist and aren't suspended)
    const { data: receiver, error: receiverError } = await adminClient
      .from('users')
      .select('id, is_active, is_suspended, is_banned, user_role')
      .eq('id', receiver_id)
      .single()

    if (receiverError || !receiver) {
      return Response.json({ error: 'Receiver not found' }, { status: 404 })
    }

    // ─── ROLE-BASED RESTRICTION ───
    if (sender.user_role === 'developer' && receiver.user_role === 'client') {
      return Response.json(
        { 
          error: 'Action restricted', 
          message: 'As a developer, you cannot initiate messages to clients. They must message you first.' 
        },
        { status: 403 }
      )
    }

    if (!receiver.is_active || !!receiver.is_suspended || !!receiver.is_banned) {
      return Response.json({ error: 'Receiver is unavailable' }, { status: 403 })
    }

    // Insert Notification
    const actionData = {
      sender_id: sender.id,
      sender_name: sender.full_name,
      sender_avatar: sender.avatar_url,
      sender_domain: sender.primary_domain,
      sender_username: sender.username,
      direct_message: message,
    }

    const { data: notification, error: notifError } = await adminClient
      .from('notifications')
      .insert({
        user_id: receiver_id,
        sender_id: sender.id, // [STABILITY] Explicit sender ID
        type: 'direct_message',
        message: `${sender.full_name} sent you a direct message`,
        action_data: actionData,
      })
      .select('id')
      .single()

    if (notifError) {
      console.error('[messages/direct] notification INSERT error:', notifError)
      return Response.json({ error: 'Failed to send message', details: notifError.message }, { status: 500 })
    }

    return Response.json({ success: true, notification_id: notification.id }, { status: 201 })
  } catch (err: any) {
    console.error('[messages/direct] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

