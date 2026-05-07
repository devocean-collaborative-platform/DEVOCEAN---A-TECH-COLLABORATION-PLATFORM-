import { auth, currentUser } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { razorpay, PRO_PRICE_PAISE } from '@/lib/razorpay/client'

// Payment tables (user_subscriptions, subscription_plans, upgrade_prompt_log,
// payment_transactions) were added in payment_migration.sql.
// The Supabase generated types haven't been regenerated yet, so we use a
// typed escape hatch. Run: supabase gen types typescript --linked > src/lib/supabase/types.ts
// after applying the migration to restore full type safety.
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as unknown as { from: (table: string) => any }
}

export async function POST() {
  // ── STEP 1: Auth ──────────────────────────────────────────────────────────
  const { userId } = await auth()
  if (!userId) return unauthorizedResponse()

  const supabaseRaw = await createAdminClient()
  const db = paymentDb(supabaseRaw)

  // ── STEP 2: Get user + subscription row ───────────────────────────────────
  const { data: user, error: userError } = await supabaseRaw
    .from('users')
    .select('id, full_name, email')
    .eq('clerk_id', userId)
    .single()

  if (userError || !user) {
    console.error('[POST /api/payments/subscribe] User fetch error:', userError)
    return Response.json(
      { error: 'USER_NOT_FOUND', message: 'User record not found.' },
      { status: 404 }
    )
  }

  const { data: sub, error: subError } = await db
    .from('user_subscriptions')
    .select('plan_name, status, razorpay_subscription_id, razorpay_customer_id')
    .eq('user_id', user.id)
    .single()

  if (subError || !sub) {
    console.error('[POST /api/payments/subscribe] Subscription row missing:', subError)
    return Response.json(
      { error: 'NO_SUBSCRIPTION_ROW', message: 'Subscription record missing.' },
      { status: 500 }
    )
  }

  // ── STEP 3: Check not already subscribed ──────────────────────────────────
  if (sub.plan_name === 'pro' && sub.status === 'active') {
    return Response.json(
      { error: 'ALREADY_PRO', message: 'You are already subscribed to DEVOCEAN Pro.' },
      { status: 409 }
    )
  }

  // ── STEP 4: Get Razorpay plan ID ─────────────────────────────────────────
  // Primary source: subscription_plans table in DB.
  // Fallback: RAZORPAY_PLAN_ID env variable (set this in .env.local and Vercel).
  const { data: plan } = await db
    .from('subscription_plans')
    .select('razorpay_plan_id')
    .eq('name', 'pro')
    .single()

  const razorpayPlanId: string =
    (plan?.razorpay_plan_id as string | null | undefined) ||
    process.env.RAZORPAY_PLAN_ID ||
    ''

  if (!razorpayPlanId || !razorpayPlanId.startsWith('plan_')) {
    console.error(
      '[POST /api/payments/subscribe] INVALID OR MISSING Razorpay Plan ID.',
      '\n  DB value:', plan?.razorpay_plan_id,
      '\n  Env value:', process.env.RAZORPAY_PLAN_ID,
      '\n  Fix: Create a Plan in Razorpay Dashboard and set RAZORPAY_PLAN_ID in your env.'
    )
    return Response.json(
      {
        error: 'PLAN_NOT_CONFIGURED',
        message: 'Payment plan is not configured on the server. Please contact support.',
      },
      { status: 500 }
    )
  }

  console.log('[POST /api/payments/subscribe] Using Razorpay Plan ID:', razorpayPlanId)

  // ── STEP 5: Create or reuse Razorpay customer ─────────────────────────────
  let customerId: string = sub.razorpay_customer_id as string
  let customerEmail = (user.email as string) || ''
  
  if (!customerId) {
    try {
      // If email is missing in our DB, try to fetch it from the latest Clerk session
      if (!customerEmail) {
        console.log('[POST /api/payments/subscribe] Email missing in DB, fetching from Clerk...')
        const clerkUser = await currentUser()
        customerEmail = clerkUser?.emailAddresses?.find(e => e.id === clerkUser.primaryEmailAddressId)?.emailAddress 
                        || clerkUser?.emailAddresses?.[0]?.emailAddress 
                        || ''
        
        // Sync it to our DB for future use
        if (customerEmail) {
          await supabaseRaw
            .from('users')
            .update({ email: customerEmail })
            .eq('id', user.id)
        }
      }

      // If STILL no email from Clerk, use a safer formatted fallback
      if (!customerEmail) {
        customerEmail = `user.${user.id.replace(/-/g, '')}@DEVOCEAN.platform`
      }

      const customerName = (user.full_name as string) || 'DEVOCEAN User'

      console.log(`[POST /api/payments/subscribe] Creating Razorpay customer: ${customerEmail}`)

      const customer = await razorpay.customers.create({
        name: customerName,
        email: customerEmail,
        fail_existing: 0, // Don't fail if they already exist in Razorpay
      })
      customerId = customer.id

      const { error: custErr } = await db
        .from('user_subscriptions')
        .update({ razorpay_customer_id: customerId })
        .eq('user_id', user.id)

      if (custErr) {
        console.warn('[POST /api/payments/subscribe] Failed to persist customer_id in DB:', custErr)
      }
    } catch (err: any) {
      console.error(
        '[POST /api/payments/subscribe] Razorpay Customer create error:',
        '\n  Error:', err.message || err,
        '\n  Description:', (err as any).description || 'No description',
        '\n  Code:', err.code,
        '\n  User ID:', user.id
      )
      
      // If it's a specific validation error from Razorpay, give a better hint
      const isEmailError = err.message?.toLowerCase().includes('email') || (err as any).description?.toLowerCase().includes('email')

      return Response.json(
        { 
          error: 'CUSTOMER_CREATE_FAILED', 
          message: isEmailError
            ? 'Your email address is invalid or missing. Please update your profile in Settings.'
            : 'We encountered an error setting up your payment profile. Please try again or contact support.'
        },
        { status: 500 }
      )
    }
  }

  // ── STEP 6: Create Razorpay subscription ──────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let subscription: any

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    subscription = await (razorpay.subscriptions as any).create({
      plan_id: razorpayPlanId,
      customer_id: customerId,
      customer_notify: 1,
      total_count: 120, // 10 years (Razorpay requires a count; set high for lifetime feel)
      quantity: 1,
      notes: { user_id: user.id, platform: 'DEVOCEAN' },
    })
  } catch (err: any) {
    console.error(
      '[POST /api/payments/subscribe] Subscription create error:',
      err,
      '\n  plan_id used:', razorpayPlanId,
      '\n  customer_id used:', customerId
    )
    return Response.json(
      { error: 'SUBSCRIPTION_CREATE_FAILED', message: 'Could not create Razorpay subscription.' },
      { status: 500 }
    )
  }

  // ── STEP 7: Store subscription in DB ─────────────────────────────────────
  const { error: updateErr } = await db
    .from('user_subscriptions')
    .update({
      razorpay_subscription_id: subscription.id,
      razorpay_customer_id: customerId,
    })
    .eq('user_id', user.id)

  if (updateErr) {
    console.warn('[POST /api/payments/subscribe] Failed to store subscription_id:', updateErr)
  }

  // ── STEP 8: Log upgrade prompt action ────────────────────────────────────
  const { data: promptRows } = await db
    .from('upgrade_prompt_log')
    .select('id')
    .eq('user_id', user.id)
    .is('action_taken', null)
    .order('shown_at', { ascending: false })
    .limit(1)

  if (promptRows?.[0]?.id) {
    await db
      .from('upgrade_prompt_log')
      .update({ action_taken: 'upgrade_clicked', acted_at: new Date().toISOString() })
      .eq('id', promptRows[0].id)
  }

  // ── STEP 9: Return subscription details to client ─────────────────────────
  return Response.json(
    {
      subscription_id: subscription.id,
      key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amount: PRO_PRICE_PAISE,
      currency: 'INR',
      user_name: user.full_name,
      user_email: user.email,
    },
    { status: 200 }
  )
}

