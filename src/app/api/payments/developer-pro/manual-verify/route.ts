import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { verifyOrderSignature } from '@/lib/razorpay/verifySignature'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

interface VerifyBody {
  razorpay_payment_id:      string
  razorpay_order_id:        string
  razorpay_signature:       string
}

export async function POST(request: Request) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    let body: VerifyBody
    try {
      body = (await request.json()) as VerifyBody
    } catch {
      return Response.json({ error: 'INVALID_BODY', message: 'Request body must be valid JSON.' }, { status: 400 })
    }

    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = body

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return Response.json(
        { error: 'MISSING_FIELDS', message: 'razorpay_payment_id, razorpay_order_id and razorpay_signature are required.' },
        { status: 400 },
      )
    }

    const isValid = verifyOrderSignature({
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
    })

    if (!isValid) {
      console.warn('[developer-pro/manual-verify] Invalid signature — possible tampering.', {
        razorpay_payment_id,
        razorpay_order_id,
      })
      return Response.json(
        { error: 'INVALID_SIGNATURE', message: 'Payment signature verification failed.' },
        { status: 400 },
      )
    }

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

    const now = new Date()
    const billingCycleStart = now.toISOString()
    const endDate = new Date(now)
    endDate.setDate(endDate.getDate() + 30) // Exactly 30 days access
    const billingCycleEnd = endDate.toISOString()

    const { error: subError } = await db
      .from('user_developer_subscriptions')
      .upsert(
        {
          user_id:                          user.id,
          plan_key:                         'developer_pro',
          status:                           'active',
          razorpay_subscription_id:         null, // manual payment, no subscription id
          billing_cycle_start:              billingCycleStart,
          billing_cycle_end:                billingCycleEnd,
          projects_uploaded_this_cycle:     0,
          proposals_submitted_this_cycle:   0,
          upgraded_at:                      billingCycleStart,
          updated_at:                       billingCycleStart,
        },
        { onConflict: 'user_id' },
      )

    if (subError) {
      console.error('[developer-pro/manual-verify] Failed to update subscription row:', subError)
      return Response.json({ error: 'DB_ERROR', message: 'Failed to activate subscription.' }, { status: 500 })
    }

    const { error: userUpdateError } = await supabase
      .from('users')
      .update({
        developer_plan: 'developer_pro',
        is_verified:    true,
      })
      .eq('id', user.id)

    if (userUpdateError) {
      console.error('[developer-pro/manual-verify] Failed to update users row:', userUpdateError)
    }

    const { error: txnError } = await db
      .from('payment_transactions')
      .insert({
        user_id:                  user.id,
        product_type:             'developer_pro',
        razorpay_payment_id,
        // Hack: put order_id into razorpay_subscription_id column if there isn't a dedicated one
        // or just leave it null since it's just a log table.
        razorpay_subscription_id: null, 
        razorpay_signature,
        amount_paise:             9900,
        currency:                 'INR',
        status:                   'captured',
        covers_cycle_start:       billingCycleStart,
        covers_cycle_end:         billingCycleEnd,
        captured_at:              billingCycleStart,
      })

    if (txnError) {
      console.error('[developer-pro/manual-verify] Failed to insert payment transaction:', txnError)
    }

    await supabase
      .from('notifications')
      .insert({
        user_id:    user.id,
        type:       'system_alert',
        title:      'Developer Pro activated! 🚀',
        message:    'You now have unlimited projects, proposals, direct messages, and a verified badge. Your manual pass is valid for 30 days.',
        is_read:    false,
        created_at: billingCycleStart,
      })
      .then(({ error }) => {
        if (error) console.warn('[developer-pro/manual-verify] Notification insert failed (non-fatal):', error)
      })

    return Response.json({
      success:           true,
      plan:              'developer_pro',
      billing_cycle_end: billingCycleEnd,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[developer-pro/manual-verify] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
