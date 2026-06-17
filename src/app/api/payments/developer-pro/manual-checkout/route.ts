import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { razorpay, PLANS } from '@/lib/razorpay'
import { unauthorizedResponse } from '@/lib/auth'

// Escape-hatch: payment tables are not yet in the generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

export async function POST() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, full_name, user_role, developer_plan')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    if (user.user_role === 'client') {
      return Response.json(
        { error: 'ROLE_MISMATCH', message: 'Clients cannot subscribe to Developer Pro.' },
        { status: 400 },
      )
    }

    const { data: existingSub } = await db
      .from('user_developer_subscriptions')
      .select('plan_key, status')
      .eq('user_id', user.id)
      .single()

    if (existingSub?.plan_key === 'developer_pro' && existingSub?.status === 'active') {
      return Response.json(
        { error: 'ALREADY_PRO', message: 'You are already subscribed to Developer Pro.' },
        { status: 409 },
      )
    }

    // Create a Razorpay Order for manual 1-month payment
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const order = await razorpay.orders.create({
      amount: PLANS.developer_pro.amount_paise,
      currency: 'INR',
      receipt: `manual_pro_${user.id}_${Date.now()}`,
      notes: {
        user_id: user.id,
        product: 'developer_pro_manual',
        plan_key: 'developer_pro',
      },
    } as any) as any

    if (!order?.id) {
      throw new Error('Razorpay order creation returned no ID.')
    }

    return Response.json({
      order_id:        order.id,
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
    
    console.error('[developer-pro/manual-checkout] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
