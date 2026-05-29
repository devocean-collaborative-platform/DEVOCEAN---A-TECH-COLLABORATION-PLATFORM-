import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { razorpay } from '@/lib/razorpay'
import { verifyPaymentSignature } from '@/lib/razorpay/verifySignature'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/workspace/verify
//
// Called by the front-end immediately after Razorpay checkout succeeds for a
// workspace subscription. Verifies signature, fetches authoritative billing
// cycle dates from Razorpay, then atomically activates the workspace.
//
// Body: {
//   razorpay_payment_id:      string
//   razorpay_subscription_id: string
//   razorpay_signature:       string
//   workspace_id:             string
// }
// ─────────────────────────────────────────────────────────────────────────────

interface VerifyBody {
  razorpay_payment_id:      string
  razorpay_subscription_id: string
  razorpay_signature:       string
  workspace_id:             string
}

export async function POST(request: Request) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Parse body ────────────────────────────────────────────────────────
    let body: VerifyBody
    try {
      body = (await request.json()) as VerifyBody
    } catch {
      return Response.json({ error: 'INVALID_BODY', message: 'Request body must be valid JSON.' }, { status: 400 })
    }

    const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature, workspace_id } = body

    if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature || !workspace_id) {
      return Response.json(
        { error: 'MISSING_FIELDS', message: 'razorpay_payment_id, razorpay_subscription_id, razorpay_signature, and workspace_id are required.' },
        { status: 400 },
      )
    }

    // ── STEP 1: Verify Razorpay payment signature ─────────────────────────
    const isValid = verifyPaymentSignature({
      razorpay_payment_id,
      razorpay_subscription_id,
      razorpay_signature,
    })

    if (!isValid) {
      console.warn('[workspace/verify] Invalid signature — possible tampering.', {
        razorpay_payment_id,
        workspace_id,
      })
      return Response.json(
        { error: 'INVALID_SIGNATURE', message: 'Payment signature verification failed.' },
        { status: 400 },
      )
    }

    // ── STEP 2: Fetch authoritative cycle dates from Razorpay ─────────────
    const rzpSub = await razorpay.subscriptions.fetch(razorpay_subscription_id)

    const billingCycleStart: string | null = rzpSub.current_start
      ? new Date((rzpSub.current_start as number) * 1000).toISOString()
      : null

    const billingCycleEnd: string | null = rzpSub.current_end
      ? new Date((rzpSub.current_end as number) * 1000).toISOString()
      : null

    // warning_start = billing_cycle_end - 7 days
    const warningStart: string | null = billingCycleEnd
      ? new Date(new Date(billingCycleEnd).getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
      : null

    // grace_period_end = billing_cycle_end + 5 days
    const gracePeriodEnd: string | null = billingCycleEnd
      ? new Date(new Date(billingCycleEnd).getTime() + 5 * 24 * 60 * 60 * 1000).toISOString()
      : null

    // ── Resolve user ──────────────────────────────────────────────────────
    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    // Fetch the current workspace subscription to detect reactivation
    const { data: existingSub } = await db
      .from('workspace_subscriptions')
      .select('status')
      .eq('workspace_id', workspace_id)
      .single()

    const wasBlocked = existingSub?.status === 'blocked'

    const now = new Date().toISOString()

    // ── STEP 3: Activate workspace_subscriptions ──────────────────────────
    const { error: subUpdateError } = await db
      .from('workspace_subscriptions')
      .upsert(
        {
          workspace_id,
          owner_user_id:            user.id,
          razorpay_subscription_id,
          status:                   'active',
          billing_cycle_start:      billingCycleStart,
          billing_cycle_end:        billingCycleEnd,
          warning_start:            warningStart,
          warning_dismissed:        false,
          warning_dismissed_at:     null,
          grace_period_end:         gracePeriodEnd,
          last_payment_at:          now,
          updated_at:               now,
        },
        { onConflict: 'workspace_id' },
      )

    if (subUpdateError) {
      console.error('[workspace/verify] Failed to update workspace_subscriptions:', subUpdateError)
      return Response.json({ error: 'DB_ERROR', message: 'Failed to activate workspace subscription.' }, { status: 500 })
    }

    // Keep the workspaces.workspace_status in sync
    await supabase
      .from('workspaces')
      .update({ workspace_status: 'active' })
      .eq('id', workspace_id)

    // ── STEP 4: Record payment transaction ────────────────────────────────
    const { error: txnError } = await db
      .from('payment_transactions')
      .insert({
        user_id:                  user.id,
        product_type:             'workspace_plan',
        workspace_id,
        razorpay_payment_id,
        razorpay_subscription_id,
        razorpay_signature,
        amount_paise:             39900,
        currency:                 'INR',
        status:                   'captured',
        covers_cycle_start:       billingCycleStart,
        covers_cycle_end:         billingCycleEnd,
        captured_at:              now,
      })

    if (txnError) {
      console.error('[workspace/verify] Failed to insert payment transaction (non-fatal):', txnError)
    }

    // ── STEP 5: System message if workspace was blocked (reactivation) ────
    if (wasBlocked) {
      await supabase
        .from('messages')
        .insert({
          workspace_id,
          sender_id:    user.id,
          content:      '✅ Workspace has been reactivated. All features restored.',
          type:         'system',
          created_at:   now,
        })
        .then(({ error }) => {
          if (error) console.warn('[workspace/verify] System message insert failed (non-fatal):', error)
        })
    }

    // ── STEP 6: Notify all active workspace members ───────────────────────
    const { data: members } = await supabase
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', workspace_id)
      .eq('status', 'active')
      .neq('user_id', user.id) // owner doesn't need to notify themselves

    const memberNotifications = (members ?? []).map((m) => ({
      user_id:    m.user_id as string,
      type:       'system_alert',
      title:      'Workspace subscription renewed 🎉',
      message:    'Your workspace subscription has been renewed. All features are active.',
      is_read:    false,
      created_at: now,
    }))

    if (memberNotifications.length > 0) {
      await supabase
        .from('notifications')
        .insert(memberNotifications)
        .then(({ error }) => {
          if (error) console.warn('[workspace/verify] Member notifications failed (non-fatal):', error)
        })
    }

    // ── STEP 7: Return success ────────────────────────────────────────────
    return Response.json({
      success:           true,
      billing_cycle_end: billingCycleEnd,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[workspace/verify] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
