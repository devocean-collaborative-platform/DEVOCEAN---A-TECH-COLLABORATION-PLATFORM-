import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { verifyWebhookSignature } from '@/lib/razorpay/verifySignature'
import { PRO_PRICE_PAISE } from '@/lib/razorpay/client'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/webhook
//
// Handles ALL Razorpay webhook events for subscription lifecycle.
// DOES NOT use Clerk auth — uses Razorpay HMAC signature verification.
// Uses Supabase SERVICE ROLE for all DB writes.
//
// Configure in Razorpay Dashboard → Settings → Webhooks:
//   URL:    https://YOUR_DOMAIN/api/payments/webhook
//   Secret: RAZORPAY_WEBHOOK_SECRET from .env.local
//   Active Events:
//     ✓ subscription.charged
//     ✓ subscription.payment_failed
//     ✓ subscription.cancelled
//     ✓ subscription.halted
//     ✓ payment.captured
// ─────────────────────────────────────────────────────────────────────────────

// Payment tables not yet in generated Supabase types — typed escape hatch.
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as unknown as { from: (table: string) => any }
}

// ── Razorpay webhook payload types ──────────────────────────────────────────

interface RazorpaySubscriptionEntity {
  id: string                     // sub_XXXXXXXXXX
  plan_id: string                // plan_XXXXXXXXXX
  customer_id: string            // cust_XXXXXXXXXX
  status: string                 // active | cancelled | halted | ...
  current_start: number | null   // Unix timestamp — billing cycle start
  current_end: number | null     // Unix timestamp — billing cycle end
  total_count: number
  paid_count: number
  notes: Record<string, string>
}

interface RazorpayPaymentEntity {
  id: string                     // pay_XXXXXXXXXX
  amount: number                 // in paise
  currency: string
  status: string                 // captured | failed | ...
  method: string                 // upi | card | netbanking | wallet | emi
  order_id: string | null
  error_code: string | null
  error_description: string | null
}

interface RazorpayWebhookEvent {
  event: string
  payload: {
    subscription?: { entity: RazorpaySubscriptionEntity }
    payment?: { entity: RazorpayPaymentEntity }
  }
}

// ── Helper: resolve user_id from razorpay_subscription_id ───────────────────
async function getUserIdBySubscription(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: { from: (table: string) => any },
  razorpaySubId: string
): Promise<string | null> {
  const { data } = await db
    .from('user_subscriptions')
    .select('user_id')
    .eq('razorpay_subscription_id', razorpaySubId)
    .single()

  return data?.user_id ?? null
}

// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  // ── STEP 1: Read raw body ─────────────────────────────────────────────────
  const rawBody = await request.text()
  const signature = request.headers.get('x-razorpay-signature')

  if (!signature) {
    console.error('[razorpay-webhook] Missing x-razorpay-signature header')
    return NextResponse.json(
      { error: 'Missing webhook signature' },
      { status: 400 }
    )
  }

  // ── STEP 2: Verify webhook signature ──────────────────────────────────────
  const isValid = verifyWebhookSignature(rawBody, signature)

  if (!isValid) {
    console.error('[razorpay-webhook] Signature verification failed')
    return NextResponse.json(
      { error: 'Invalid webhook signature' },
      { status: 400 }
    )
  }

  // ── STEP 3: Parse event ───────────────────────────────────────────────────
  const event = JSON.parse(rawBody) as RazorpayWebhookEvent
  const { event: eventType, payload } = event

  console.log(`[razorpay-webhook] Received event: ${eventType}`)

  const supabaseRaw = await createAdminClient()
  const db = paymentDb(supabaseRaw)

  // ── STEP 4: Handle each event type ────────────────────────────────────────

  // ┌──────────────────────────────────────────────────────────────────────────
  // │ subscription.charged
  // │ Monthly renewal payment succeeded — reset limits & extend cycle
  // └──────────────────────────────────────────────────────────────────────────
  if (eventType === 'subscription.charged') {
    const sub = payload.subscription?.entity
    const payment = payload.payment?.entity

    if (!sub) {
      console.error('[razorpay-webhook] subscription.charged: Missing subscription entity')
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const userId = await getUserIdBySubscription(db, sub.id)
    if (!userId) {
      console.error(`[razorpay-webhook] subscription.charged: No user found for sub ${sub.id}`)
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const cycleStart = sub.current_start
      ? new Date(sub.current_start * 1000).toISOString()
      : new Date().toISOString()
    const cycleEnd = sub.current_end
      ? new Date(sub.current_end * 1000).toISOString()
      : null
    const now = new Date().toISOString()

    // Update subscription — RESET monthly limits
    const { error: subErr } = await db
      .from('user_subscriptions')
      .update({
        status: 'active',
        billing_cycle_start: cycleStart,
        billing_cycle_end: cycleEnd,
        collab_sends_this_cycle: 0,
        projects_uploaded_this_cycle: 0,
        updated_at: now,
      })
      .eq('razorpay_subscription_id', sub.id)

    if (subErr) {
      console.error('[razorpay-webhook] subscription.charged: DB update failed:', subErr)
    }

    // Log payment transaction
    if (payment) {
      const validMethods = ['upi', 'card', 'netbanking', 'wallet', 'emi']
      const paymentMethod = validMethods.includes(payment.method) ? payment.method : 'other'

      await db.from('payment_transactions').insert({
        user_id: userId,
        razorpay_payment_id: payment.id,
        razorpay_subscription_id: sub.id,
        amount_paise: payment.amount || PRO_PRICE_PAISE,
        currency: payment.currency || 'INR',
        plan_name: 'pro',
        status: 'captured',
        payment_method: paymentMethod,
        covers_cycle_start: cycleStart,
        covers_cycle_end: cycleEnd,
        captured_at: now,
      })
    }

    // Notify user
    await supabaseRaw.from('notifications').insert({
      user_id: userId,
      type: 'subscription_renewed',
      message: '✅ Pro subscription renewed for another month. Monthly limits have been reset.',
    })

    console.log(`[razorpay-webhook] subscription.charged: User ${userId} renewed ✓`)
    return NextResponse.json({ received: true }, { status: 200 })
  }

  // ┌──────────────────────────────────────────────────────────────────────────
  // │ subscription.payment_failed
  // │ Payment failed — start 7-day grace period
  // └──────────────────────────────────────────────────────────────────────────
  if (eventType === 'subscription.payment_failed') {
    const sub = payload.subscription?.entity
    const payment = payload.payment?.entity

    if (!sub) {
      console.error('[razorpay-webhook] subscription.payment_failed: Missing subscription entity')
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const userId = await getUserIdBySubscription(db, sub.id)
    if (!userId) {
      console.error(`[razorpay-webhook] subscription.payment_failed: No user for sub ${sub.id}`)
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const now = new Date()
    const gracePeriodEnd = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) // +7 days

    // Set grace period
    const { error: subErr } = await db
      .from('user_subscriptions')
      .update({
        status: 'grace_period',
        grace_period_end: gracePeriodEnd.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq('razorpay_subscription_id', sub.id)

    if (subErr) {
      console.error('[razorpay-webhook] subscription.payment_failed: DB update failed:', subErr)
    }

    // Log failed transaction
    if (payment) {
      await db.from('payment_transactions').insert({
        user_id: userId,
        razorpay_payment_id: payment.id,
        razorpay_subscription_id: sub.id,
        amount_paise: payment.amount || PRO_PRICE_PAISE,
        currency: payment.currency || 'INR',
        plan_name: 'pro',
        status: 'failed',
        error_code: payment.error_code,
        error_description: payment.error_description,
      })
    }

    // Notify user
    await supabaseRaw.from('notifications').insert({
      user_id: userId,
      type: 'payment_failed',
      message:
        '⚠️ Your Pro payment failed. Update your payment details to avoid losing access. Grace period: 7 days.',
    })

    console.log(`[razorpay-webhook] subscription.payment_failed: User ${userId} → grace period`)
    return NextResponse.json({ received: true }, { status: 200 })
  }

  // ┌──────────────────────────────────────────────────────────────────────────
  // │ subscription.cancelled
  // │ User cancelled — keep Pro until billing_cycle_end
  // └──────────────────────────────────────────────────────────────────────────
  if (eventType === 'subscription.cancelled') {
    const sub = payload.subscription?.entity

    if (!sub) {
      console.error('[razorpay-webhook] subscription.cancelled: Missing subscription entity')
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const userId = await getUserIdBySubscription(db, sub.id)
    if (!userId) {
      console.error(`[razorpay-webhook] subscription.cancelled: No user for sub ${sub.id}`)
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const now = new Date().toISOString()

    // Mark as cancelled — DO NOT immediately downgrade
    // User keeps Pro until billing_cycle_end passes
    const { error: subErr } = await db
      .from('user_subscriptions')
      .update({
        status: 'cancelled',
        cancelled_at: now,
        updated_at: now,
      })
      .eq('razorpay_subscription_id', sub.id)

    if (subErr) {
      console.error('[razorpay-webhook] subscription.cancelled: DB update failed:', subErr)
    }

    // Notify user
    await supabaseRaw.from('notifications').insert({
      user_id: userId,
      type: 'subscription_cancelled',
      message:
        '📋 Pro subscription cancelled. Your Pro access continues until the end of your current billing cycle.',
    })

    console.log(`[razorpay-webhook] subscription.cancelled: User ${userId}`)
    return NextResponse.json({ received: true }, { status: 200 })
  }

  // ┌──────────────────────────────────────────────────────────────────────────
  // │ subscription.halted
  // │ Too many failed payments — Razorpay halted the subscription
  // │ Immediately downgrade to free tier
  // └──────────────────────────────────────────────────────────────────────────
  if (eventType === 'subscription.halted') {
    const sub = payload.subscription?.entity

    if (!sub) {
      console.error('[razorpay-webhook] subscription.halted: Missing subscription entity')
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const userId = await getUserIdBySubscription(db, sub.id)
    if (!userId) {
      console.error(`[razorpay-webhook] subscription.halted: No user for sub ${sub.id}`)
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const now = new Date().toISOString()

    // Expire subscription — downgrade to free
    const { error: subErr } = await db
      .from('user_subscriptions')
      .update({
        status: 'expired',
        plan_name: 'free',
        downgraded_at: now,
        updated_at: now,
      })
      .eq('razorpay_subscription_id', sub.id)

    if (subErr) {
      console.error('[razorpay-webhook] subscription.halted: subscription update failed:', subErr)
    }

    // Remove Pro from users table
    const { error: userErr } = await supabaseRaw
      .from('users')
      .update({
        subscription_tier: 'free',
        is_verified: false,
      })
      .eq('id', userId)

    if (userErr) {
      console.error('[razorpay-webhook] subscription.halted: users update failed:', userErr)
    }

    // Notify user
    await supabaseRaw.from('notifications').insert({
      user_id: userId,
      type: 'subscription_expired',
      message:
        '❌ Your Pro subscription has ended due to payment failures. You have been downgraded to the free tier.',
    })

    console.log(`[razorpay-webhook] subscription.halted: User ${userId} → free tier`)
    return NextResponse.json({ received: true }, { status: 200 })
  }

  // ┌──────────────────────────────────────────────────────────────────────────
  // │ payment.captured
  // │ Successful payment confirmation (including first activation)
  // └──────────────────────────────────────────────────────────────────────────
  if (eventType === 'payment.captured') {
    const payment = payload.payment?.entity

    if (!payment) {
      console.error('[razorpay-webhook] payment.captured: Missing payment entity')
      return NextResponse.json({ received: true }, { status: 200 })
    }

    const now = new Date().toISOString()

    // Update existing transaction row if it exists
    const { error: txErr } = await db
      .from('payment_transactions')
      .update({
        status: 'captured',
        captured_at: now,
      })
      .eq('razorpay_payment_id', payment.id)

    if (txErr) {
      // May not exist yet if this fires before subscription.charged — that's OK
      console.warn('[razorpay-webhook] payment.captured: Transaction update warn:', txErr)
    }

    console.log(`[razorpay-webhook] payment.captured: ${payment.id}`)
    return NextResponse.json({ received: true }, { status: 200 })
  }

  // ┌──────────────────────────────────────────────────────────────────────────
  // │ Unhandled event — log but return 200 so Razorpay doesn't retry
  // └──────────────────────────────────────────────────────────────────────────
  console.log(`[razorpay-webhook] Unhandled event: ${eventType}`)

  // ── STEP 5: Always return 200 ─────────────────────────────────────────────
  return NextResponse.json({ received: true }, { status: 200 })
}

