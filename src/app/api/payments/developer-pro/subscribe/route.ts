import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { razorpay, PLANS } from '@/lib/razorpay'
import { unauthorizedResponse } from '@/lib/auth'

// Escape-hatch: payment tables are not yet in the generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/developer-pro/subscribe
//
// Creates a Razorpay subscription for the Developer Pro plan and persists the
// subscription ID so the front-end can open the Razorpay checkout modal.
//
// Steps:
//   1. Auth + role guard  — clients cannot subscribe to Developer Pro
//   2. Idempotency check  — already active → 409
//   3. Get / create Razorpay customer
//   4. Create Razorpay subscription
//   5. Persist subscription ID to user_developer_subscriptions
//   6. Return checkout payload to client
// ─────────────────────────────────────────────────────────────────────────────

export async function POST() {
  try {
    // ── STEP 1: Auth ──────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    // Resolve Clerk ID → Supabase user row
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, full_name, user_role, developer_plan')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    // Clients have a different product (Workspace Plan) — block them here.
    if (user.user_role === 'client') {
      return Response.json(
        { error: 'ROLE_MISMATCH', message: 'Clients cannot subscribe to Developer Pro.' },
        { status: 400 },
      )
    }

    // ── STEP 2: Idempotency — already on Developer Pro ────────────────────
    const { data: existingSub } = await db
      .from('user_developer_subscriptions')
      .select('plan_key, status, razorpay_subscription_id, razorpay_customer_id')
      .eq('user_id', user.id)
      .single()

    if (existingSub?.plan_key === 'developer_pro' && existingSub?.status === 'active') {
      return Response.json(
        { error: 'ALREADY_PRO', message: 'You are already subscribed to Developer Pro.' },
        { status: 409 },
      )
    }

    // ── STEP 3: Get or create Razorpay customer ───────────────────────────
    let customerId: string = existingSub?.razorpay_customer_id ?? ''

    if (!customerId) {
      // Check if user has a customer ID from other workspaces
      const { data: wsSub } = await db
        .from('workspace_subscriptions')
        .select('razorpay_customer_id')
        .eq('owner_user_id', user.id)
        .limit(1)
        .maybeSingle()
        
      if (wsSub?.razorpay_customer_id) {
        customerId = wsSub.razorpay_customer_id
      }
    }

    if (!customerId) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const customer = await razorpay.customers.create({
          name:  user.full_name ?? 'Developer',
          email: user.email ?? '',
          contact: '9999999999',
          fail_existing: 0,
        }) as any
        customerId = customer.id
      } catch (custErr: any) {
        if (custErr?.error?.description?.toLowerCase().includes('exist')) {
          const parts = (user.email || 'user@example.com').split('@')
          const uniqueEmail = `${parts[0]}+${Date.now()}@${parts[1] || 'devocean.com'}`
          const customer = await razorpay.customers.create({
            name:  user.full_name ?? 'Developer',
            email: uniqueEmail,
            contact: '9999999999',
            fail_existing: 0,
          }) as any
          customerId = customer.id
        } else {
          throw custErr
        }
      }

      // Persist customer ID immediately so it is reused on retries
      await db
        .from('user_developer_subscriptions')
        .upsert(
          { user_id: user.id, razorpay_customer_id: customerId },
          { onConflict: 'user_id' },
        )
    }

    // ── STEP 4: Create Razorpay subscription ──────────────────────────────
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const subscription = await razorpay.subscriptions.create({
      plan_id:         PLANS.developer_pro.plan_id,
      customer_id:     customerId,
      quantity:        1,
      total_count:     12, // 12 months; Razorpay auto-renews beyond this by default
      customer_notify: 1,  // Razorpay sends payment receipts to customer
      notes: {
        user_id:  user.id,
        product:  'developer_pro',
        plan_key: 'developer_pro',
      },
    } as any) as any

    if (!subscription?.id) {
      throw new Error('Razorpay subscription creation returned no ID.')
    }

    // ── STEP 5: Persist subscription ID ───────────────────────────────────
    const { error: upsertError } = await db
      .from('user_developer_subscriptions')
      .upsert(
        {
          user_id:                    user.id,
          razorpay_subscription_id:   subscription.id,
          razorpay_customer_id:       customerId,
          updated_at:                 new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      )

    if (upsertError) {
      console.error('[developer-pro/subscribe] DB upsert error:', upsertError)
      // Non-fatal — the subscription was created in Razorpay; the webhook will
      // reconcile the DB on payment.captured event.
    }

    // ── STEP 6: Return checkout payload ───────────────────────────────────
    return Response.json({
      subscription_id: subscription.id,
      key_id:          process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amount:          PLANS.developer_pro.amount_paise,
      currency:        'INR',
      user_name:       user.full_name ?? '',
      user_email:      user.email ?? '',
    })
  } catch (err: any) {
    let message = 'Internal Server Error'
    if (err instanceof Error) {
      message = err.message
    } else if (err?.error?.description) {
      message = err.error.description
    } else if (typeof err === 'string') {
      message = err
    } else if (err?.message) {
      message = err.message
    }
    
    console.error('[developer-pro/subscribe] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
