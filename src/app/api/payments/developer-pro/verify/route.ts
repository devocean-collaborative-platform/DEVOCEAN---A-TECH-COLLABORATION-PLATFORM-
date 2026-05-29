import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { razorpay } from '@/lib/razorpay'
import { verifyPaymentSignature } from '@/lib/razorpay/verifySignature'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/developer-pro/verify
//
// Called by the front-end immediately after Razorpay checkout succeeds.
// Verifies the payment signature, fetches cycle dates from Razorpay, then
// atomically upgrades the user to Developer Pro in the database.
//
// Body: { razorpay_payment_id, razorpay_subscription_id, razorpay_signature }
// ─────────────────────────────────────────────────────────────────────────────

interface VerifyBody {
  razorpay_payment_id:      string
  razorpay_subscription_id: string
  razorpay_signature:       string
}

export async function POST(request: Request) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Parse body ────────────────────────────────────────────────────────
    let body: VerifyBody
    try {
      body = (await request.json()) as VerifyBody
    } catch {
      return Response.json({ error: 'INVALID_BODY', message: 'Request body must be valid JSON.' }, { status: 400 })
    }

    const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = body

    if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature) {
      return Response.json(
        { error: 'MISSING_FIELDS', message: 'razorpay_payment_id, razorpay_subscription_id and razorpay_signature are required.' },
        { status: 400 },
      )
    }

    // ── STEP 1: Verify Razorpay signature ─────────────────────────────────
    const isValid = verifyPaymentSignature({
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_signature,
    })

    if (!isValid) {
      console.warn('[developer-pro/verify] Invalid signature — possible tampering.', {
        razorpay_payment_id,
        razorpay_subscription_id,
      })
      return Response.json(
        { error: 'INVALID_SIGNATURE', message: 'Payment signature verification failed.' },
        { status: 400 },
      )
    }

    // ── STEP 2: Fetch subscription details from Razorpay ──────────────────
    // Gives us authoritative billing cycle timestamps (current_start / current_end).
    const rzpSub = await razorpay.subscriptions.fetch(razorpay_subscription_id)

    const billingCycleStart: string | null = rzpSub.current_start
      ? new Date((rzpSub.current_start as number) * 1000).toISOString()
      : null

    const billingCycleEnd: string | null = rzpSub.current_end
      ? new Date((rzpSub.current_end as number) * 1000).toISOString()
      : null

    // ── Resolve Clerk ID → Supabase user ──────────────────────────────────
    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, full_name')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    const now = new Date().toISOString()

    // ── STEP 3: Upgrade user_developer_subscriptions ──────────────────────
    const { error: subError } = await db
      .from('user_developer_subscriptions')
      .upsert(
        {
          user_id:                          user.id,
          plan_key:                         'developer_pro',
          status:                           'active',
          razorpay_subscription_id,
          billing_cycle_start:              billingCycleStart,
          billing_cycle_end:                billingCycleEnd,
          projects_uploaded_this_cycle:     0,
          proposals_submitted_this_cycle:   0,
          upgraded_at:                      now,
          updated_at:                       now,
        },
        { onConflict: 'user_id' },
      )

    if (subError) {
      console.error('[developer-pro/verify] Failed to update subscription row:', subError)
      return Response.json({ error: 'DB_ERROR', message: 'Failed to activate subscription.' }, { status: 500 })
    }

    // ── STEP 4: Mark user as Developer Pro + verified ─────────────────────
    const { error: userUpdateError } = await supabase
      .from('users')
      .update({
        developer_plan: 'developer_pro',
        is_verified:    true,
      })
      .eq('id', user.id)

    if (userUpdateError) {
      console.error('[developer-pro/verify] Failed to update users row:', userUpdateError)
      // Non-fatal — subscription row is the source of truth for gating
    }

    // ── STEP 5: Record payment transaction ────────────────────────────────
    const { error: txnError } = await db
      .from('payment_transactions')
      .insert({
        user_id:                  user.id,
        product_type:             'developer_pro',
        razorpay_payment_id,
        razorpay_subscription_id,
        razorpay_signature,
        amount_paise:             9900,
        currency:                 'INR',
        status:                   'captured',
        covers_cycle_start:       billingCycleStart,
        covers_cycle_end:         billingCycleEnd,
        captured_at:              now,
      })

    if (txnError) {
      console.error('[developer-pro/verify] Failed to insert payment transaction:', txnError)
      // Non-fatal — the subscription is active; re-reconcile via webhook if needed
    }

    // ── STEP 6: Create in-app notification ────────────────────────────────
    await supabase
      .from('notifications')
      .insert({
        user_id:    user.id,
        type:       'system_alert',
        title:      'Developer Pro activated! 🚀',
        message:    'You now have unlimited projects, proposals, direct messages, and a verified badge.',
        is_read:    false,
        created_at: now,
      })
      .then(({ error }) => {
        if (error) console.warn('[developer-pro/verify] Notification insert failed (non-fatal):', error)
      })

    // ── STEP 7: Return success ────────────────────────────────────────────
    return Response.json({
      success:           true,
      plan:              'developer_pro',
      billing_cycle_end: billingCycleEnd,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[developer-pro/verify] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
