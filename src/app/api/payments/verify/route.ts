import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { verifyPaymentSignature } from '@/lib/razorpay/verifySignature'
import { razorpay, PRO_PRICE_PAISE } from '@/lib/razorpay/client'
import { z } from 'zod'

// Payment tables not yet in generated Supabase types — typed escape hatch.
// Run: supabase gen types typescript --linked > src/lib/supabase/types.ts
// after applying payment_migration.sql to restore full type safety.
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as unknown as { from: (table: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/verify
// Verifies a successful Razorpay payment and activates DEVOCEAN Pro.
// Called by the frontend after the Razorpay checkout modal closes.
// ─────────────────────────────────────────────────────────────────────────────

const verifyBodySchema = z.object({
  razorpay_payment_id: z.string().min(1, 'razorpay_payment_id is required'),
  razorpay_subscription_id: z.string().min(1, 'razorpay_subscription_id is required'),
  razorpay_signature: z.string().min(1, 'razorpay_signature is required'),
})

export async function POST(request: Request) {
  // ── STEP 1: Auth + validate body ──────────────────────────────────────────
  const { userId: authUserId } = await auth()
  if (!authUserId) return unauthorizedResponse()

  const rawBody = await request.json()
  const parsed = verifyBodySchema.safeParse(rawBody)

  if (!parsed.success) {
    return Response.json(
      {
        error: 'VALIDATION_ERROR',
        message: 'Missing or invalid payment fields.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    )
  }

  const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature } = parsed.data

  // ── STEP 2: Verify HMAC-SHA256 signature ──────────────────────────────────
  const isValid = verifyPaymentSignature({
    razorpay_payment_id,
    razorpay_subscription_id,
    razorpay_signature,
  })

  if (!isValid) {
    console.error('[POST /api/payments/verify] Signature mismatch — possible tampering')
    return Response.json(
      { error: 'INVALID_SIGNATURE', message: 'Payment signature verification failed.' },
      { status: 400 }
    )
  }

  // ── STEP 3: Fetch subscription + payment from Razorpay ────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let rzpSub: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let rzpPayment: any

  try {
    rzpSub = await razorpay.subscriptions.fetch(razorpay_subscription_id)
  } catch (err) {
    console.error('[POST /api/payments/verify] Failed to fetch subscription from Razorpay:', err)
    return Response.json(
      { error: 'RAZORPAY_FETCH_FAILED', message: 'Could not verify subscription with Razorpay.' },
      { status: 502 }
    )
  }

  try {
    rzpPayment = await razorpay.payments.fetch(razorpay_payment_id)
  } catch (err) {
    console.error('[POST /api/payments/verify] Failed to fetch payment from Razorpay:', err)
    return Response.json(
      { error: 'RAZORPAY_FETCH_FAILED', message: 'Could not verify payment with Razorpay.' },
      { status: 502 }
    )
  }

  // ── STEP 4: Get user + subscription from our DB ───────────────────────────
  const supabaseRaw = await createAdminClient()
  const db = paymentDb(supabaseRaw)

  const { data: user, error: userError } = await supabaseRaw
    .from('users')
    .select('id')
    .eq('clerk_id', authUserId)
    .single()

  if (userError || !user?.id) {
    console.error('[POST /api/payments/verify] User not found:', userError)
    return Response.json(
      { error: 'USER_NOT_FOUND', message: 'User record not found.' },
      { status: 404 }
    )
  }

  const { data: sub, error: subError } = await db
    .from('user_subscriptions')
    .select('*')
    .eq('user_id', user.id)
    .single()

  if (subError || !sub) {
    console.error('[POST /api/payments/verify] Subscription row missing:', subError)
    return Response.json(
      { error: 'NO_SUBSCRIPTION_ROW', message: 'Subscription record missing.' },
      { status: 500 }
    )
  }

  // ── STEP 5: Verify payment belongs to this user ───────────────────────────
  if (sub.razorpay_subscription_id && sub.razorpay_subscription_id !== razorpay_subscription_id) {
    console.error(
      '[POST /api/payments/verify] Subscription mismatch:',
      `DB=${sub.razorpay_subscription_id}, Request=${razorpay_subscription_id}`
    )
    return Response.json(
      { error: 'SUBSCRIPTION_MISMATCH', message: 'Subscription does not belong to this user.' },
      { status: 403 }
    )
  }

  // ── STEP 6: Activate Pro in our DB (SERVICE ROLE) ─────────────────────────
  const cycleStart = rzpSub.current_start
    ? new Date(rzpSub.current_start * 1000).toISOString()
    : new Date().toISOString()
  const cycleEnd = rzpSub.current_end
    ? new Date(rzpSub.current_end * 1000).toISOString()
    : null

  const now = new Date().toISOString()

  // 6a. Update user_subscriptions
  const { error: activateErr } = await db
    .from('user_subscriptions')
    .update({
      plan_name: 'pro',
      status: 'active',
      razorpay_subscription_id,
      billing_cycle_start: cycleStart,
      billing_cycle_end: cycleEnd,
      collab_sends_this_cycle: 0,
      projects_uploaded_this_cycle: 0,
      upgraded_at: now,
      updated_at: now,
    })
    .eq('user_id', user.id)

  if (activateErr) {
    console.error('[POST /api/payments/verify] Failed to activate Pro:', activateErr)
    return Response.json(
      { error: 'ACTIVATION_FAILED', message: 'Failed to activate Pro subscription.' },
      { status: 500 }
    )
  }

  // 6b. Update users table for search priority + verified badge
  // (The trg_sync_subscription_tier trigger also does this automatically,
  //  but we set it explicitly here for immediate consistency.)
  const { error: userUpdateErr } = await supabaseRaw
    .from('users')
    .update({
      subscription_tier: 'pro',
      is_verified: true,
    })
    .eq('id', user.id)

  if (userUpdateErr) {
    // Non-fatal — trigger will sync this
    console.warn('[POST /api/payments/verify] users table update warn:', userUpdateErr)
  }

  // ── STEP 7: Record transaction ────────────────────────────────────────────
  const validMethods = ['upi', 'card', 'netbanking', 'wallet', 'emi']
  const paymentMethod = validMethods.includes(rzpPayment.method)
    ? rzpPayment.method
    : 'other'

  const { error: txErr } = await db
    .from('payment_transactions')
    .insert({
      user_id: user.id,
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_signature,
      amount_paise: PRO_PRICE_PAISE,
      currency: 'INR',
      plan_name: 'pro',
      status: 'captured',
      payment_method: paymentMethod,
      covers_cycle_start: cycleStart,
      covers_cycle_end: cycleEnd,
      captured_at: now,
    })

  if (txErr) {
    // Non-fatal — subscription is already activated
    console.warn('[POST /api/payments/verify] Transaction log warn:', txErr)
  }

  // ── STEP 8: Insert success notification ───────────────────────────────────
  const { error: notifErr } = await supabaseRaw
    .from('notifications')
    .insert({
      user_id: user.id,
      type: 'subscription_activated',
      message: '🎉 Welcome to DEVOCEAN Pro! All features unlocked.',
    })

  if (notifErr) {
    // Non-fatal
    console.warn('[POST /api/payments/verify] Notification insert warn:', notifErr)
  }

  // ── STEP 9: Log upgrade prompt resolution ─────────────────────────────────
  const { data: promptRows } = await db
    .from('upgrade_prompt_log')
    .select('id')
    .eq('user_id', user.id)
    .eq('action_taken', 'upgrade_clicked')
    .order('shown_at', { ascending: false })
    .limit(1)

  if (promptRows?.[0]?.id) {
    await db
      .from('upgrade_prompt_log')
      .update({ action_taken: 'paid_successfully', acted_at: now })
      .eq('id', promptRows[0].id)
  }

  // ── STEP 10: Return success ───────────────────────────────────────────────
  return Response.json(
    {
      success: true,
      plan: 'pro',
      billing_cycle_end: cycleEnd,
      message: 'Pro subscription activated successfully!',
    },
    { status: 200 }
  )
}

