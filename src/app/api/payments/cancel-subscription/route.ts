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

    const supabase = await createAdminClient()

    // 1. Get the internal user id
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    let subscriptionId = null

    if (plan_key === 'developer_pro') {
      const { data: sub } = await supabase
        .from('user_developer_subscriptions')
        .select('razorpay_subscription_id, status')
        .eq('user_id', user.id)
        .eq('plan_key', 'developer_pro')
        .single()
        
      if (!sub || !sub.razorpay_subscription_id) {
        return Response.json({ error: 'No active subscription found' }, { status: 404 })
      }
      subscriptionId = sub.razorpay_subscription_id
    } else {
      // Workspace plan cancellation logic...
      // Ensuring the user is the owner
      const { data: wsSub } = await supabase
        .from('workspace_subscriptions')
        .select('razorpay_subscription_id, status, owner_user_id')
        .eq('workspace_id', workspace_id)
        .single()
        
      if (!wsSub || wsSub.owner_user_id !== user.id) {
        return Response.json({ error: 'Not authorized to cancel this workspace' }, { status: 403 })
      }
      subscriptionId = wsSub.razorpay_subscription_id
    }

    // 2. Cancel at end of current billing cycle — workspace stays active until then, only next renewal is stopped
    await razorpay.subscriptions.cancel(subscriptionId, true)

    // 3. Immediately update the database to reflect the cancellation intent so UI updates properly on refresh
    if (plan_key === 'developer_pro') {
      await supabase
        .from('user_developer_subscriptions')
        .update({ status: 'cancelled' })
        .eq('razorpay_subscription_id', subscriptionId)
    } else {
      // Update workspace_subscriptions — this is the source of truth read by /api/payments/workspace/limits
      const { error: updateError } = await supabase
        .from('workspace_subscriptions')
        .update({ status: 'cancelled' })
        .eq('razorpay_subscription_id', subscriptionId)
        
      if (updateError) {
        throw new Error('Failed to update subscription status in database: ' + updateError.message)
      }
    }

    return Response.json({ success: true })

  } catch (error: any) {
    console.error('Cancel subscription error:', error)
    return Response.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    )
  }
}
