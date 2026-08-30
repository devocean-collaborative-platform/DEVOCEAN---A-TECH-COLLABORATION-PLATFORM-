import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkOnboarding, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, messageRatelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'


const SendDirectMessageSchema = z.object({
  receiver_id: z.string().uuid(),
  message: z.string().min(1).max(1000),
  notification_id: z.string().optional(),
})

const DeleteMessageSchema = z.object({
  id: z.string().uuid(),
})

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Returns true if sender is allowed to INITIATE (not just reply to) a DM. */
function canInitiateDM(sender: { developer_plan: string; user_role: string }) {
  return (
    sender.developer_plan === 'developer_pro' ||
    sender.user_role === 'client' ||
    sender.user_role === 'admin'
  )
}

// ─── POST — Send a direct message ─────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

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

    const { receiver_id, message, notification_id } = result.data
    const adminClient = await createAdminClient()

    // Resolve sender
    const { data: sender, error: senderError } = await adminClient
      .from('users')
      .select('id, full_name, avatar_url, primary_domain, username, is_suspended, is_banned, user_role, developer_plan')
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

    // Self-message guard
    if (receiver_id === sender.id) {
      return Response.json({ error: 'You cannot message yourself' }, { status: 400 })
    }

    // ── Access control ──────────────────────────────────────────────────────
    let hasAccess = canInitiateDM(sender)
    let isReplyToNotification = false

    // Free developer: can reply if they received a DM from this person.
    if (!hasAccess) {
      let grantedByReply = false

      // Check A: specific notification_id provided — if this notification exists
      // and is of type direct_message, grant access immediately.
      // We trust the notification_id as proof of prior contact.
      console.log('[messages/direct POST] Check A starting with notification_id:', notification_id, 'sender.id:', sender.id)
      if (notification_id) {
        const { data: notif, error: notifErr } = await adminClient
          .from('notifications')
          .select('id, sender_id, action_data, type, user_id')
          .eq('id', notification_id)
          .maybeSingle()

        console.log('[messages/direct POST] Check A fetched notif:', notif, 'error:', notifErr)

        if (notif && notif.type === 'direct_message') {
          // The notification is a DM notification. Grant access for reply.
          grantedByReply = true
          console.log('[messages/direct POST] Access granted via notification_id:', notification_id)
        } else {
          console.log('[messages/direct POST] Check A condition failed. notif.type:', notif?.type)
        }
      }

      // Check B: any direct_message notification from that sender ever received by current user
      if (!grantedByReply) {
        const { data: notifBySender } = await adminClient
          .from('notifications')
          .select('id')
          .eq('user_id', sender.id)
          .eq('type', 'direct_message')
          .eq('sender_id', receiver_id)
          .limit(1)
          .maybeSingle()

        if (notifBySender) {
          grantedByReply = true
          console.log('[messages/direct POST] Access granted via notification from sender:', receiver_id)
        }
      }

      // Check C: action_data.sender_id match (for older notifications without sender_id column)
      if (!grantedByReply) {
        const { data: notifByActionData } = await adminClient
          .from('notifications')
          .select('id, action_data')
          .eq('user_id', sender.id)
          .eq('type', 'direct_message')
          .limit(10)
          .order('created_at', { ascending: false })
        
        if (notifByActionData) {
          const matchingNotif = notifByActionData.find((n: any) => {
            const ad = typeof n.action_data === 'string' ? JSON.parse(n.action_data || '{}') : (n.action_data || {})
            return ad.sender_id === receiver_id
          })
          if (matchingNotif) {
            grantedByReply = true
            console.log('[messages/direct POST] Access granted via action_data match for sender:', receiver_id)
          }
        }
      }

      // Check D: any prior DM sent TO this user FROM the receiver (prior conversation exists)
      if (!grantedByReply) {
        const { data: priorDM } = await adminClient
          .from('direct_messages')
          .select('id')
          .eq('sender_id', receiver_id)
          .eq('receiver_id', sender.id)
          .limit(1)
          .maybeSingle()

        if (priorDM) {
          grantedByReply = true
          console.log('[messages/direct POST] Access granted via prior DM from receiver')
        }
      }

      if (grantedByReply) {
        hasAccess = true
        isReplyToNotification = true
      }
    }

    // Workspace owner (free developer who owns an active workspace)
    if (!hasAccess) {
      const { data: ws } = await adminClient
        .from('workspace_subscriptions')
        .select('id')
        .eq('owner_user_id', sender.id)
        .in('status', ['active', 'trialing'])
        .limit(1)
        .maybeSingle()

      if (ws) hasAccess = true
    }

    if (!hasAccess) {
      console.log('[messages/direct POST] Access denied. sender:', sender.id, 'receiver:', receiver_id, 'isReply:', isReplyToNotification);
      return Response.json({
        error: 'Pro Feature Required',
        message: 'Direct messaging is a premium feature. Upgrade your plan to unlock.',
        code: 'UPGRADE_REQUIRED',
      }, { status: 403 })
    }

    // Rate limit
    const rateLimitResp = await checkRateLimit(messageRatelimit, sender.id)
    if (rateLimitResp) return rateLimitResp

    // Resolve receiver
    const { data: receiver, error: receiverError } = await adminClient
      .from('users')
      .select('id, is_active, is_suspended, is_banned, user_role, email, email_notifications')
      .eq('id', receiver_id)
      .single()

    if (receiverError || !receiver) {
      return Response.json({ error: 'Receiver not found' }, { status: 404 })
    }

    if (receiver.is_active === false || receiver.is_suspended || receiver.is_banned) {
      return Response.json({ error: 'Receiver is unavailable', message: 'The receiver is currently unavailable or banned.' }, { status: 403 })
    }

    // ── Persist message to direct_messages table ────────────────────────────
    const { data: insertedMsg, error: dmInsertError } = await adminClient
      .from('direct_messages')
      .insert({ sender_id: sender.id, receiver_id, message })
      .select('id, created_at')
      .single()

    if (dmInsertError || !insertedMsg) {
      console.error('[messages/direct POST] dm INSERT error:', dmInsertError)
      return Response.json({ error: 'Failed to store message', message: dmInsertError?.message || 'Database error while inserting message.' }, { status: 500 })
    }

    // ── Create notification for receiver ────────────────────────────────────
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
        sender_id: sender.id,
        type: 'direct_message',
        message: `${sender.full_name} sent you a direct message`,
        action_data: actionData,
      })
      .select('id')
      .single()

    if (notifError) {
      console.error('[messages/direct POST] notification INSERT error:', notifError)
      // Message already persisted — don't fail the whole request
      return Response.json({ success: true, notification_id: null, message_id: insertedMsg.id, created_at: insertedMsg.created_at }, { status: 201 })
    }

    // If replying to a notification: mark it read (keep it, don't delete)
    // so both parties can still view full history in the panel
    if (isReplyToNotification && notification_id) {
      await adminClient
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notification_id)
    }

    // --- EMAIL NOTIFICATIONS (DM) ---
    if (receiver.email && receiver.email_notifications !== false) {
      try {
        const { getNewDMEmailHtml, sendEmail } = await import('@/lib/email/resend')
        const { shouldSendEmailNotification } = await import('@/lib/email/rate-limit')
        
        // Rate limit: 1 DM email per 15 mins per receiver
        const canSend = await shouldSendEmailNotification(receiver.id, 'dm', 15)
        if (canSend) {
          const chatUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://devocean.com') + '/profile/' + sender.id + '?tab=overview'
          const html = getNewDMEmailHtml(sender.full_name, message, chatUrl)
          sendEmail({
            to: receiver.email,
            subject: 'New message from ' + sender.full_name,
            html
          }).catch(console.error)
        }
      } catch (err) {
        console.error('Failed to send DM email:', err)
      }
    }

    return Response.json({ success: true, notification_id: notification.id, message_id: insertedMsg.id, created_at: insertedMsg.created_at }, { status: 201 })
  } catch (err: any) {
    console.error('[messages/direct POST] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── GET — Fetch conversation history ─────────────────────────────────────────
//
// Query params:
//   with    — UUID of the other party (required)
//   cursor  — ISO timestamp for cursor-based pagination (optional)
//   limit   — messages per page, default 40, max 60 (optional)

export async function GET(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const onboardingResp = await checkOnboarding(clerkId)
    if (onboardingResp) return onboardingResp

    const { searchParams } = new URL(request.url)
    const otherUserId = searchParams.get('with')
    const cursor = searchParams.get('cursor')
    const limitRaw = parseInt(searchParams.get('limit') ?? '40', 10)
    const limit = Math.min(Math.max(limitRaw, 1), 60)

    if (!otherUserId || !/^[0-9a-f-]{36}$/i.test(otherUserId)) {
      return Response.json({ error: 'Missing or invalid `with` param' }, { status: 400 })
    }

    const adminClient = await createAdminClient()

    const { data: me, error: meError } = await adminClient
      .from('users')
      .select('id, is_suspended, is_banned')
      .eq('clerk_id', clerkId)
      .single()

    if (meError || !me) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    if (!!me.is_suspended || !!me.is_banned) {
      return Response.json({ error: 'Account restricted' }, { status: 403 })
    }

    // Security: only fetch messages where current user is sender OR receiver
    let query = adminClient
      .from('direct_messages')
      .select('id, sender_id, receiver_id, message, is_deleted, created_at')
      .or(
        `and(sender_id.eq.${me.id},receiver_id.eq.${otherUserId}),` +
        `and(sender_id.eq.${otherUserId},receiver_id.eq.${me.id})`
      )
      .order('created_at', { ascending: false })
      .limit(limit + 1)   // fetch one extra to detect hasMore

    if (cursor) {
      query = query.lt('created_at', cursor)
    }

    const { data: messages, error: fetchError } = await query

    if (fetchError) {
      console.error('[messages/direct GET] fetch error:', fetchError)
      return Response.json({ error: 'Failed to fetch messages', message: fetchError.message }, { status: 500 })
    }

    const hasMore = messages.length > limit
    const page = hasMore ? messages.slice(0, limit) : messages

    return Response.json({
      messages: page.reverse(),  // chronological order for the UI
      hasMore,
    })
  } catch (err: any) {
    console.error('[messages/direct GET] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─── DELETE — Soft-delete own message ─────────────────────────────────────────
//
// Query param: id — UUID of the direct_message to soft-delete

export async function DELETE(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const onboardingResp = await checkOnboarding(clerkId)
    if (onboardingResp) return onboardingResp

    const { searchParams } = new URL(request.url)
    const parsed = DeleteMessageSchema.safeParse({ id: searchParams.get('id') })
    if (!parsed.success) {
      return Response.json({ error: 'Invalid or missing message `id`' }, { status: 400 })
    }

    const adminClient = await createAdminClient()

    const { data: me, error: meError } = await adminClient
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (meError || !me) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // Verify ownership before soft-deleting
    const { data: msg, error: fetchErr } = await adminClient
      .from('direct_messages')
      .select('id, sender_id, is_deleted')
      .eq('id', parsed.data.id)
      .single()

    if (fetchErr || !msg) {
      return Response.json({ error: 'Message not found' }, { status: 404 })
    }

    if (msg.sender_id !== me.id) {
      return Response.json({ error: 'Forbidden — you can only delete your own messages' }, { status: 403 })
    }

    if (msg.is_deleted) {
      return Response.json({ success: true })  // idempotent
    }

    const { error: updateErr } = await adminClient
      .from('direct_messages')
      .update({ is_deleted: true })
      .eq('id', parsed.data.id)

    if (updateErr) {
      console.error('[messages/direct DELETE] update error:', updateErr)
      return Response.json({ error: 'Failed to delete message' }, { status: 500 })
    }

    return Response.json({ success: true })
  } catch (err: any) {
    console.error('[messages/direct DELETE] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

