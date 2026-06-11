import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { razorpay } from '@/lib/razorpay'
import { unauthorizedResponse } from '@/lib/auth'

export async function POST(request: Request) {
  try {
    const { userId } = await auth()
    if (!userId) return unauthorizedResponse()

    const body = await request.json()
    const { plan_key, workspace_id } = body

    if (!['developer_pro', 'workspace_plan'].includes(plan_key)) {
      return Response.json({ error: 'Invalid plan_key' }, { status: 400 })
    }

    if (plan_key === 'workspace_plan' && !workspace_id) {
      return Response.json({ error: 'workspace_id is required for workspace_plan' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // 1. Get the internal user id
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, full_name')
      .eq('clerk_id', userId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // 2. Map plan_key to Razorpay Plan ID
    // Defaulting to env variables. You would ideally map these accurately.
    const rzpPlanId = plan_key === 'developer_pro' 
      ? process.env.RAZORPAY_DEV_PRO_PLAN_ID 
      : process.env.RAZORPAY_WORKSPACE_PLAN_ID || process.env.RAZORPAY_DEV_PRO_PLAN_ID

    if (!rzpPlanId) {
      console.error('Razorpay Plan ID not configured')
      return Response.json({ error: 'Payment plan configuration error' }, { status: 500 })
    }

    // 3. Create the subscription in Razorpay
    const subscription = await razorpay.subscriptions.create({
      plan_id: rzpPlanId,
      customer_notify: 1,
      total_count: 120, // E.g. 10 years
      notes: {
        user_id: user.id,
        plan_key: plan_key,
        workspace_id: workspace_id || ''
      }
    })

    if (!subscription || !subscription.id) {
      throw new Error('Failed to create Razorpay subscription')
    }

    // 4. Create an initial "created" transaction record
    await supabase.from('payment_transactions').insert({
      user_id: user.id,
      product_type: plan_key,
      workspace_id: workspace_id || null,
      razorpay_subscription_id: subscription.id,
      amount_paise: plan_key === 'developer_pro' ? 9900 : 39900,
      currency: 'INR',
      status: 'created',
    })

    // Return the subscription ID to the frontend
    return Response.json({
      subscription_id: subscription.id,
      user_name: user.full_name,
      user_email: user.email,
    })

  } catch (error: any) {
    console.error('Create subscription error:', error)
    return Response.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    )
  }
}
