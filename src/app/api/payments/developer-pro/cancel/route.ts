import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { razorpay } from '@/lib/razorpay'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/developer-pro/cancel
//
// Cancels the user's Developer Pro subscription at the end of the current
// billing period (cancel_at_cycle_end = true). The user retains Pro access
// until billing_cycle_end; Razorpay's subscription.cancelled webhook will
// perform the final downgrade.
//
// Steps:
//   1. Auth → resolve user
//   2. Fetch active subscription ID from DB
//   3. Cancel in Razorpay (at period end)
//   4. Mark as 'cancelled' in user_developer_subscriptions
//   5. Return access_until date so the UI can show "Pro until …"
// ─────────────────────────────────────────────────────────────────────────────

export async function POST() {
  try {
    // ── STEP 1: Auth ──────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    // Resolve Clerk ID → Supabase user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    // ── STEP 2: Fetch subscription row ────────────────────────────────────
    const { data: sub, error: subError } = await db
      .from('user_developer_subscriptions')
      .select('razorpay_subscription_id, status, billing_cycle_end')
      .eq('user_id', user.id)
      .single()

    if (subError || !sub) {
      return Response.json(
        { error: 'NO_SUBSCRIPTION', message: 'No Developer Pro subscription found.' },
        { status: 404 },
      )
    }

    if (!sub.razorpay_subscription_id) {
      return Response.json(
        { error: 'NO_RAZORPAY_ID', message: 'Subscription has no Razorpay ID — contact support.' },
        { status: 422 },
      )
    }

    if (sub.status === 'cancelled') {
      return Response.json(
        { error: 'ALREADY_CANCELLED', message: 'Subscription is already cancelled.' },
        { status: 409 },
      )
    }

    // ── STEP 3: Cancel in Razorpay at period end ──────────────────────────
    // Second argument `true` = cancel_at_cycle_end (user keeps Pro access until cycle ends)
    await razorpay.subscriptions.cancel(sub.razorpay_subscription_id as string, true)

    // ── STEP 4: Update subscription status in DB ──────────────────────────
    const now = new Date().toISOString()

    const { error: updateError } = await db
      .from('user_developer_subscriptions')
      .update({
        status:       'cancelled',
        cancelled_at: now,
        updated_at:   now,
      })
      .eq('user_id', user.id)

    if (updateError) {
      console.error('[developer-pro/cancel] DB update error:', updateError)
      // Non-fatal — Razorpay will fire subscription.cancelled webhook which
      // will reconcile the status. Log and continue.
    }

    // Insert a notification so the user knows inside the app
    await supabase
      .from('notifications')
      .insert({
        user_id:    user.id,
        type:       'system_alert',
        title:      'Developer Pro cancelled',
        message:    sub.billing_cycle_end
          ? `Your Pro access remains active until ${new Date(sub.billing_cycle_end as string).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.`
          : 'Your Pro access will remain active until the end of your billing period.',
        is_read:    false,
        created_at: now,
      })
      .then(({ error }) => {
        if (error) console.warn('[developer-pro/cancel] Notification insert failed (non-fatal):', error)
      })

    // ── STEP 5: Return access_until ───────────────────────────────────────
    return Response.json({
      success:      true,
      access_until: sub.billing_cycle_end ?? null,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[developer-pro/cancel] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
