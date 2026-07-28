import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { razorpay } from '@/lib/razorpay'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/workspace/cancel
//
// Cancels a workspace subscription at the end of the current billing cycle.
// Requester must be the workspace owner.
//
// Body: { workspace_id: string }
// ─────────────────────────────────────────────────────────────────────────────

interface CancelBody {
  workspace_id: string
}

export async function POST(request: Request) {
  try {
    // ── Auth Check ────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    let body: CancelBody
    try {
      body = (await request.json()) as CancelBody
    } catch {
      return Response.json({ error: 'INVALID_BODY', message: 'Request body must be valid JSON.' }, { status: 400 })
    }

    const { workspace_id } = body
    if (!workspace_id) {
      return Response.json({ error: 'MISSING_FIELD', message: 'workspace_id is required.' }, { status: 400 })
    }

    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    // Resolve Clerk ID → Supabase user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, full_name')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    // Verify requester is workspace owner
    const { data: membership, error: memberError } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspace_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single()

    if (memberError || !membership) {
      return Response.json(
        { error: 'NOT_MEMBER', message: 'You are not an active member of this workspace.' },
        { status: 403 },
      )
    }

    if (membership.role !== 'owner') {
      return Response.json(
        { error: 'NOT_OWNER', message: 'Only the workspace owner can cancel the subscription.' },
        { status: 403 },
      )
    }

    // Fetch subscription details
    const { data: sub, error: subError } = await db
      .from('workspace_subscriptions')
      .select('razorpay_subscription_id, status, billing_cycle_end')
      .eq('workspace_id', workspace_id)
      .single()

    if (subError || !sub) {
      return Response.json(
        { error: 'NO_SUBSCRIPTION', message: 'No subscription record found for this workspace.' },
        { status: 404 },
      )
    }

    if (sub.status === 'cancelled' || sub.status === 'pending_cancellation') {
      return Response.json(
        { error: 'ALREADY_CANCELLED', message: 'Subscription is already scheduled for cancellation or has been cancelled.' },
        { status: 409 },
      )
    }

    // If subscription is in trial or manually set up without Razorpay ID,
    // schedule cancellation at cycle end — do NOT lock immediately.
    if (!sub.razorpay_subscription_id) {
      const now = new Date().toISOString()
      await db
        .from('workspace_subscriptions')
        .update({
          status:       'pending_cancellation',
          auto_renew:   false,
          cancelled_at: now,
          updated_at:   now,
        })
        .eq('workspace_id', workspace_id)

      return Response.json({
        success:      true,
        access_until: sub.billing_cycle_end ?? null,
        message:      'Workspace plan scheduled for cancellation at end of billing cycle.',
      })
    }

    // Cancel at the END of the current billing cycle (cancel_at_cycle_end = true).
    // Razorpay will stop auto-renewing but the workspace stays active until billing_cycle_end.
    try {
      await razorpay.subscriptions.cancel(sub.razorpay_subscription_id as string, true)
    } catch (rzpErr: any) {
      console.warn('[workspace/cancel] Razorpay API warning:', rzpErr)
      // If Razorpay says it's already cancelled or completed, we proceed to update our local DB.
      // We proceed regardless so the user is not stuck with an internal server error.
    }

    const now = new Date().toISOString()

    // Mark the subscription as PENDING cancellation — NOT cancelled yet.
    // The workspace remains fully writable until billing_cycle_end.
    // The Razorpay `subscription.cancelled` webhook fires at cycle end and
    // sets status='cancelled', which is the true lock trigger.
    const { error: updateError } = await db
      .from('workspace_subscriptions')
      .update({
        status:       'pending_cancellation',
        auto_renew:   false,
        cancelled_at: now,
        updated_at:   now,
      })
      .eq('workspace_id', workspace_id)

    if (updateError) {
      console.error('[workspace/cancel] DB update error:', updateError)
    }

    // Insert system message inside the workspace
    await supabase
      .from('messages')
      .insert({
        workspace_id,
        sender_id:         user.id,
        content:           '❌ Workspace subscription has been cancelled by the owner. Access will end at the end of the current billing cycle.',
        is_encrypted:      false,
        is_system_message: true,
        message_type:      'system',
        created_at:        now,
      })
      .then(({ error }) => {
        if (error) console.warn('[workspace/cancel] System message insertion failed:', error)
      })

    // Notify all active workspace members (except the owner who cancelled it)
    const { data: members } = await supabase
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', workspace_id)
      .eq('status', 'active')
      .neq('user_id', user.id)

    const notifications = (members ?? []).map((m) => ({
      user_id:    m.user_id as string,
      type:       'system_alert',
      title:      'Workspace subscription cancelled',
      message:    sub.billing_cycle_end
        ? `Workspace subscription was cancelled by the owner. Features remain active until ${new Date(sub.billing_cycle_end as string).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.`
        : 'Workspace subscription was cancelled by the owner. Features remain active until the end of the cycle.',
      is_read:    false,
      created_at: now,
    }))

    if (notifications.length > 0) {
      await supabase
        .from('notifications')
        .insert(notifications)
        .then(({ error }) => {
          if (error) console.warn('[workspace/cancel] In-app notifications insert failed:', error)
        })
    }

    return Response.json({
      success:      true,
      access_until: sub.billing_cycle_end ?? null,
      message:      'Workspace plan scheduled for cancellation.',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[workspace/cancel] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
