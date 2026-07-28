import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ── Helpers for date math ─────────────────────────────────────────────────────
function daysUntil(dateString: string | null): number | null {
  if (!dateString) return null
  const diffTime = new Date(dateString).getTime() - new Date().getTime()
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/payments/workspace/limits
//
// Returns subscription status, storage limits, and feature flags for a workspace.
// Requester must be an active workspace member.
//
// Query Params: ?workspace_id=UUID
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: Request) {
  try {
    // ── Auth Check ────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const { searchParams } = new URL(request.url)
    const workspace_id = searchParams.get('workspace_id')

    if (!workspace_id) {
      return Response.json({ error: 'MISSING_WORKSPACE_ID', message: 'workspace_id query parameter is required.' }, { status: 400 })
    }

    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    // Resolve Clerk ID → Supabase user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    // Verify membership
    const { data: membership, error: memberError } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspace_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single()

    if (memberError || !membership) {
      return Response.json(
        { error: 'NOT_MEMBER', message: 'You are not an active member of this workspace.' },
        { status: 403 },
      )
    }

    // Fetch workspace subscription details
    const { data: sub, error: subError } = await db
      .from('workspace_subscriptions')
      .select('*')
      .eq('workspace_id', workspace_id)
      .single()

    if (subError || !sub) {
      return Response.json(
        { error: 'NO_SUBSCRIPTION', message: 'No subscription record found for this workspace.' },
        { status: 404 },
      )
    }

    const isOwner = membership.role === 'owner'
    const status = sub.status as 'trial' | 'active' | 'warning' | 'grace_period' | 'blocked' | 'cancelled' | 'completed' | 'pending_cancellation'

    const storageUsed = Number(sub.storage_used_bytes ?? 0)
    const storageLimit = Number(sub.storage_limit_bytes ?? 5368709120) // Default 5 GB
    const storageRemaining = Math.max(0, storageLimit - storageUsed)
    const storagePercentage = storageLimit > 0 ? (storageUsed / storageLimit) * 100 : 0

    // Feature Flags & Banner triggers
    const showWarningBanner = status === 'warning' && !sub.warning_dismissed
    const showGraceBanner = status === 'grace_period'

    // ─── Core locking logic ───────────────────────────────────────────────────
    //
    // RULES:
    //  • 'active'               → never blocked
    //  • 'pending_cancellation' → never blocked (auto-renew OFF but cycle not ended)
    //  • 'cancelled'            → blocked ONLY after billing_cycle_end has passed
    //  • 'blocked'              → always blocked
    //
    const billingCycleEnd    = sub.billing_cycle_end ? new Date(sub.billing_cycle_end) : null
    const isPastBillingEnd   = billingCycleEnd ? new Date() > billingCycleEnd : false

    // 'pending_cancellation' must NEVER trigger the lock — this is the key fix.
    const isEffectivelyBlocked =
      status === 'blocked' ||
      (status === 'cancelled' && isPastBillingEnd)

    // Yellow banner: show while cancellation is scheduled but access is still live
    const showPendingCancellationBanner =
      status === 'pending_cancellation' ||
      (status === 'cancelled' && !isPastBillingEnd)

    const showBlockedBanner = isEffectivelyBlocked
    const canWriteMessages  = !isEffectivelyBlocked

    return Response.json({
      workspace_id,
      plan:               'workspace_plan',
      status,
      payment_mode:       sub.payment_mode,
      auto_renew:         sub.auto_renew ?? true,
      cancelled_at:       sub.cancelled_at ?? null,
      billing_cycle_end:  sub.billing_cycle_end,
      days_until_renewal: daysUntil(sub.billing_cycle_end),
      trial_end:          sub.trial_end,
      days_left_in_trial: daysUntil(sub.trial_end),
      grace_period_end:   sub.grace_period_end,
      days_left_in_grace: daysUntil(sub.grace_period_end),
      storage: {
        used_bytes:      storageUsed,
        limit_bytes:     storageLimit,
        remaining_bytes: storageRemaining,
        percentage:      storagePercentage,
      },
      features: {
        can_write_messages:           canWriteMessages,
        show_warning_banner:          showWarningBanner,
        show_grace_banner:            showGraceBanner,
        show_blocked_banner:          showBlockedBanner,
        show_pending_cancellation_banner: showPendingCancellationBanner,
        is_effectively_blocked:       isEffectivelyBlocked,
        is_owner:                     isOwner,
      },
    }, { status: 200 })

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[workspace/limits] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
