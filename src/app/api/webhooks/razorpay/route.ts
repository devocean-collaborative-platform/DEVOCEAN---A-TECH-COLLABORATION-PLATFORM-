import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/server'
import { verifyWebhookSignature } from '@/lib/razorpay'

export async function POST(request: Request) {
  try {
    const body = await request.text()
    const signature = (await headers()).get('x-razorpay-signature')

    if (!signature) {
      return Response.json({ error: 'Missing signature' }, { status: 400 })
    }

    if (!verifyWebhookSignature(body, signature)) {
      return Response.json({ error: 'Invalid signature' }, { status: 400 })
    }

    const event = JSON.parse(body)
    const supabase = await createAdminClient()

    if (event.event === 'subscription.charged') {
      const subscription = event.payload.subscription.entity
      const payment = event.payload.payment.entity
      const notes = subscription.notes || {}
      
      const userId = notes.user_id
      const planKey = notes.plan_key
      const workspaceId = notes.workspace_id

      if (!userId) {
        return Response.json({ success: true, message: 'No user_id in notes, ignoring' })
      }

      // Update payment transaction
      await supabase
        .from('payment_transactions')
        .update({
          razorpay_payment_id: payment.id,
          razorpay_order_id: payment.order_id,
          status: 'captured',
          captured_at: new Date().toISOString()
        })
        .eq('razorpay_subscription_id', subscription.id)

      if (planKey === 'developer_pro') {
        // Upgrade Developer
        await supabase
          .from('user_developer_subscriptions')
          .upsert({
            user_id: userId,
            plan_key: 'developer_pro',
            status: 'active',
            razorpay_subscription_id: subscription.id,
            razorpay_customer_id: payment.customer_id,
            billing_cycle_start: new Date(subscription.current_start * 1000).toISOString(),
            billing_cycle_end: new Date(subscription.current_end * 1000).toISOString(),
            upgraded_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id' })

        // Unlock features immediately
        await supabase
          .from('users')
          .update({ developer_plan: 'developer_pro', is_verified: true })
          .eq('id', userId)
          
      } else if (planKey === 'workspace_plan' && workspaceId) {
        // Upgrade Workspace
        await supabase
          .from('workspace_subscriptions')
          .update({
            status: 'active',
            ...(notes.payment_mode ? { payment_mode: notes.payment_mode } : {}),
            razorpay_subscription_id: subscription.id,
            razorpay_customer_id: payment.customer_id,
            billing_cycle_start: new Date(subscription.current_start * 1000).toISOString(),
            billing_cycle_end: new Date(subscription.current_end * 1000).toISOString(),
            last_payment_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            warning_dismissed: false
          })
          .eq('workspace_id', workspaceId)
      }

    } else if (event.event === 'subscription.cancelled' || event.event === 'subscription.halted') {
      const subscription = event.payload.subscription.entity
      const notes = subscription.notes || {}
      
      const userId = notes.user_id
      const planKey = notes.plan_key
      const workspaceId = notes.workspace_id

      if (planKey === 'developer_pro') {
        await supabase
          .from('user_developer_subscriptions')
          .update({
            status: 'cancelled',
            cancelled_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('razorpay_subscription_id', subscription.id)
          
        // Downgrade user back to free
        await supabase
          .from('users')
          .update({ developer_plan: 'developer_free', is_verified: false })
          .eq('id', userId)

      } else if (planKey === 'workspace_plan' && workspaceId) {
        await supabase
          .from('workspace_subscriptions')
          .update({
            status: 'cancelled',
            updated_at: new Date().toISOString()
          })
          .eq('workspace_id', workspaceId)
      }
    }

    return Response.json({ success: true })
  } catch (error: any) {
    console.error('Webhook error:', error)
    return Response.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
