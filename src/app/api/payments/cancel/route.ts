import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { razorpay } from '@/lib/razorpay/client'

// Use admin client escape hatch until types are regenerated
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as unknown as { from: (table: string) => any }
}

export async function POST() {
  try {
    const { userId } = await auth()
    if (!userId) return unauthorizedResponse()

    const supabaseRaw = await createAdminClient()
    const db = paymentDb(supabaseRaw)

    // 1. Get user and inner join subscription
    const { data: user, error: userError } = await supabaseRaw
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    const { data: sub, error: subError } = await db
      .from('user_subscriptions')
      .select('*')
      .eq('user_id', user.id)
      .single()

    if (subError || !sub) {
      return Response.json({ error: 'NO_SUBSCRIPTION', message: 'Subscription record missing.' }, { status: 404 })
    }

    if (sub.status !== 'active' || !sub.razorpay_subscription_id) {
      return Response.json({ error: 'NOT_ACTIVE', message: 'No active subscription found to cancel.' }, { status: 400 })
    }

    // 2. Call Razorpay API to cancel
    try {
      // Cancel at cycle end: cancel_at_cycle_end: 0 means cancel immediately. 
      // We will cancel immediately to avoid complicated webhook grace period states for MVP, 
      // or we can set cancel_at_cycle_end: 1 (not fully supported by Razorpay basic SDK methods always,
      // the param is typically `cancel_at_cycle_end`).
      // According to Razorpay doc: cancel a subscription -> POST /subscriptions/{sub_id}/cancel
      // passing { cancel_at_cycle_end: 0 } cancels immediately.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (razorpay.subscriptions as any).cancel(sub.razorpay_subscription_id, false)
    } catch (rzpErr: any) {
      console.error('[POST /api/payments/cancel] Razorpay cancel failed:', rzpErr)
      return Response.json({ error: 'RAZORPAY_ERROR', message: 'Failed to cancel subscription at payment gateway.' }, { status: 500 })
    }

    // 3. Update database status to cancelled
    const { error: updateErr } = await db
      .from('user_subscriptions')
      .update({
        status: 'cancelled',
        plan_name: 'free' // Demote to free immediately upon cancellation
      })
      .eq('id', sub.id)

    if (updateErr) {
      console.error('[POST /api/payments/cancel] Update DB error:', updateErr)
      // Even if DB fails, the razorpay cancel went through, so we log it
    }

    return Response.json({ success: true, message: 'Subscription cancelled successfully.' }, { status: 200 })
  } catch (error) {
    console.error('[POST /api/payments/cancel] Unexpected error:', error)
    return Response.json({ error: 'INTERNAL_ERROR', message: 'Something went wrong.' }, { status: 500 })
  }
}

