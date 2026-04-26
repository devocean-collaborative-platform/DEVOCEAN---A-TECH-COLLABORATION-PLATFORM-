import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/server'
import { verifyWebhookSignature } from '@/lib/razorpay/verifySignature'

// Payment tables not yet in generated types — typed escape hatch.
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as unknown as { from: (table: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/webhooks/razorpay
//
// Razorpay Dashboard → Settings → Webhooks:
//   URL:    https://YOUR_DOMAIN/api/webhooks/razorpay
//   Secret: RAZORPAY_WEBHOOK_SECRET in .env.local
//   Events: subscription.activated, subscription.charged,
//           subscription.cancelled, subscription.paused,
//           subscription.resumed, payment.failed
// ─────────────────────────────────────────────────────────────────────────────

interface RazorpaySubscriptionEntity {
  id: string
  plan_id: string
  customer_id: string
  status: string
  current_start: number | null
  current_end: number | null
  total_count: number
  paid_count: number
  notes: Record<string, string>
}

interface RazorpayPaymentEntity {
  id: string
  amount: number
  currency: string
  status: string
  method: string
  error_code: string | null
  error_description: string | null
}

interface RazorpayWebhookPayload {
  event: string
  payload: {
    subscription?: { entity: RazorpaySubscriptionEntity }
    payment?: { entity: RazorpayPaymentEntity }
  }
}

export async function POST(request: Request) {
  // 1. Read raw body for HMAC verification
  const rawBody = await request.text()
  const headerPayload = await headers()
  const signature = headerPayload.get('x-razorpay-signature')

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 })
  }

  // 2. Verify signature
  if (!verifyWebhookSignature(rawBody, signature)) {
    console.error('[razorpay-webhook] Signature verification failed')
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const webhook = JSON.parse(rawBody) as RazorpayWebhookPayload
  const { event, payload } = webhook
  console.log(`[razorpay-webhook] Received: ${event}`)

  const supabaseRaw = await createAdminClient()
  const db = paymentDb(supabaseRaw)

  // ─── subscription.activated / subscription.charged ────────────────────────
  if (event === 'subscription.activated' || event === 'subscription.charged') {
    const sub = payload.subscription?.entity
    const payment = payload.payment?.entity

    if (!sub) {
      return NextResponse.json({ error: 'Missing subscription data' }, { status: 400 })
    }

    const userId = sub.notes?.user_id
    if (!userId) {
      return NextResponse.json({ error: 'Missing user_id in notes' }, { status: 400 })
    }

    const cycleStart = sub.current_start
      ? new Date(sub.current_start * 1000).toISOString()
      : new Date().toISOString()
    const cycleEnd = sub.current_end
      ? new Date(sub.current_end * 1000).toISOString()
      : null

    const { error: subErr } = await db
      .from('user_subscriptions')
      .update({
        plan_name: 'pro',
        status: 'active',
        razorpay_subscription_id: sub.id,
        razorpay_customer_id: sub.customer_id,
        billing_cycle_start: cycleStart,
        billing_cycle_end: cycleEnd,
        upgraded_at: new Date().toISOString(),
      })
      .eq('user_id', userId)

    if (subErr) {
      console.error(`[razorpay-webhook] ${event}: DB update failed:`, subErr)
      return NextResponse.json({ error: 'DB update failed' }, { status: 500 })
    }

    if (payment) {
      const validMethods = ['upi', 'card', 'netbanking', 'wallet', 'emi']
      const paymentMethod = validMethods.includes(payment.method) ? payment.method : 'other'

      await db.from('payment_transactions').insert({
        user_id: userId,
        razorpay_payment_id: payment.id,
        razorpay_subscription_id: sub.id,
        amount_paise: payment.amount,
        currency: payment.currency || 'INR',
        plan_name: 'pro',
        status: 'captured',
        payment_method: paymentMethod,
        covers_cycle_start: cycleStart,
        covers_cycle_end: cycleEnd,
        captured_at: new Date().toISOString(),
      })
    }

    const { data: promptRows } = await db
      .from('upgrade_prompt_log')
      .select('id')
      .eq('user_id', userId)
      .eq('action_taken', 'upgrade_clicked')
      .order('shown_at', { ascending: false })
      .limit(1)

    if (promptRows?.[0]?.id) {
      await db
        .from('upgrade_prompt_log')
        .update({ action_taken: 'paid_successfully', acted_at: new Date().toISOString() })
        .eq('id', promptRows[0].id)
    }

    console.log(`[razorpay-webhook] ${event}: User ${userId} → Pro ✓`)
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  // ─── subscription.cancelled ───────────────────────────────────────────────
  if (event === 'subscription.cancelled') {
    const userId = payload.subscription?.entity?.notes?.user_id
    if (!userId) return NextResponse.json({ error: 'Missing user_id' }, { status: 400 })

    await db
      .from('user_subscriptions')
      .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
      .eq('user_id', userId)

    console.log(`[razorpay-webhook] subscription.cancelled: User ${userId}`)
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  // ─── subscription.paused ──────────────────────────────────────────────────
  if (event === 'subscription.paused') {
    const userId = payload.subscription?.entity?.notes?.user_id
    if (!userId) return NextResponse.json({ error: 'Missing user_id' }, { status: 400 })

    await db.from('user_subscriptions').update({ status: 'paused' }).eq('user_id', userId)
    console.log(`[razorpay-webhook] subscription.paused: User ${userId}`)
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  // ─── subscription.resumed ─────────────────────────────────────────────────
  if (event === 'subscription.resumed') {
    const userId = payload.subscription?.entity?.notes?.user_id
    if (!userId) return NextResponse.json({ error: 'Missing user_id' }, { status: 400 })

    await db.from('user_subscriptions').update({ status: 'active' }).eq('user_id', userId)
    console.log(`[razorpay-webhook] subscription.resumed: User ${userId}`)
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  // ─── payment.failed ───────────────────────────────────────────────────────
  if (event === 'payment.failed') {
    const payment = payload.payment?.entity
    console.warn(`[razorpay-webhook] payment.failed: ${payment?.id} — ${payment?.error_description}`)
    return NextResponse.json({ ok: true }, { status: 200 })
  }

  // Unhandled — acknowledge so Razorpay doesn't retry
  console.log(`[razorpay-webhook] Unhandled event: ${event}`)
  return NextResponse.json({ ok: true, skipped: true }, { status: 200 })
}

