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
      const { data: membership } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspace_id)
        .eq('user_id', user.id)
        .eq('status', 'active')
        .single()
        
      if (!membership || membership.role !== 'owner') {
        return Response.json({ error: 'Not authorized to cancel this workspace' }, { status: 403 })
      }

      const { data: wsSub } = await supabase
        .from('workspace_subscriptions')
        .select('razorpay_subscription_id, status')
        .eq('workspace_id', workspace_id)
        .single()
        
      if (!wsSub) {
        return Response.json({ error: 'No subscription record found for this workspace' }, { status: 404 })
      }

      // If no Razorpay ID (manual/admin subscription), schedule cancellation locally.
      // Do NOT set status='cancelled' immediately — the workspace should stay usable
      // until billing_cycle_end. We mark it as 'pending_cancellation' so the UI
      // can show the yellow banner while all features remain enabled.
      if (!wsSub.razorpay_subscription_id) {
        const now = new Date().toISOString()
        const { error: localCancelErr } = await supabase
          .from('workspace_subscriptions')
          .update({
            status:       'pending_cancellation',
            auto_renew:   false,
            cancelled_at: now,
            updated_at:   now,
          })
          .eq('workspace_id', workspace_id)
        if (localCancelErr) throw new Error('Failed to schedule cancellation: ' + localCancelErr.message)
        return Response.json({ success: true, message: 'Workspace plan scheduled for cancellation at end of billing cycle.' })
      }

      subscriptionId = wsSub.razorpay_subscription_id
    }

    // 2. Cancel at end of current billing cycle (cancel_at_cycle_end = true).
    //    This tells Razorpay to stop auto-renewal but NOT to terminate immediately.
    //    The workspace remains fully active until billing_cycle_end.
    try {
      await razorpay.subscriptions.cancel(subscriptionId, true)
    } catch (rzpErr: any) {
      console.warn('[cancel-subscription] Razorpay cancel warning:', rzpErr?.error?.description || rzpErr)
      // Proceed to update local DB even if Razorpay says it's already completed/cancelled
    }

    // 3. Record cancellation intent in DB.
    //
    //    • developer_pro  → set status='cancelled' immediately (DevPro has no
    //      workspace-lock concept; the user just loses Pro features at cycle end)
    //
    //    • workspace_plan → do NOT set status='cancelled' yet.
    //      Instead set auto_renew=false + cancelled_at=now so the UI shows
    //      the yellow "cancellation scheduled" banner while ALL workspace inputs
    //      remain active.  The Razorpay webhook (subscription.cancelled) will
    //      fire AFTER billing_cycle_end and set status='cancelled' at that point,
    //      which is when useWorkspaceLimits correctly locks the workspace.
    const now = new Date().toISOString()
    if (plan_key === 'developer_pro') {
      await supabase
        .from('user_developer_subscriptions')
        .update({ status: 'pending_cancellation', cancelled_at: now, updated_at: now })
        .eq('razorpay_subscription_id', subscriptionId)
    } else {
      // Source of truth read by /api/payments/workspace/limits
      const { error: updateError } = await supabase
        .from('workspace_subscriptions')
        .update({
          status:       'pending_cancellation', // <-- stays active until cycle end
          auto_renew:   false,
          cancelled_at: now,
          updated_at:   now,
        })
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
