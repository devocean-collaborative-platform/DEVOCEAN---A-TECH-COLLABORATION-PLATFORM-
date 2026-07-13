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
// cycle dates from Razorpay, then atomically activates the workspace and
// sends real-time reactivation notifications to all team members.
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
  workspace_id?:            string
  workspace_data?:          { name: string, tech_domain: string, project_type: string }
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

    const { razorpay_payment_id, razorpay_subscription_id, razorpay_signature, workspace_id, workspace_data } = body

    if (!razorpay_payment_id || !razorpay_subscription_id || !razorpay_signature || (!workspace_id && !workspace_data)) {
      return Response.json(
        { error: 'MISSING_FIELDS', message: 'razorpay_payment_id, razorpay_subscription_id, razorpay_signature, and (workspace_id or workspace_data) are required.' },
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

    const paymentMode = rzpSub.notes?.payment_mode as 'automatic' | 'manual' | undefined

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

    let final_workspace_id = workspace_id;

    // ── OPTIONAL STEP: Create Workspace if it does not exist ──────────────
    if (!final_workspace_id && workspace_data) {
      // Create the workspace
      const { data: newWs, error: wsCreateError } = await supabase
        .from('workspaces')
        .insert({
          name: workspace_data.name,
          tech_domain: workspace_data.tech_domain,
          project_type: workspace_data.project_type,
          created_by: user.id,
          workspace_status: 'active'
        })
        .select('id')
        .single()
        
      if (wsCreateError || !newWs) {
        console.error('[workspace/verify] Failed to create new workspace:', wsCreateError)
        return Response.json({ error: 'DB_ERROR', message: 'Failed to create workspace.' }, { status: 500 })
      }
      
      final_workspace_id = newWs.id
      
      // Add the creator as owner
      await supabase
        .from('workspace_members')
        .insert({
          workspace_id: final_workspace_id,
          user_id: user.id,
          role: 'owner',
          status: 'active',
          joined_at: new Date().toISOString()
        })
    }

    if (!final_workspace_id) {
      return Response.json({ error: 'MISSING_WORKSPACE', message: 'Could not determine workspace ID.' }, { status: 400 })
    }

    // Fetch members to determine if this is a reactivation and to notify them later
    const { data: members, error: membersError } = await supabase
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', final_workspace_id)
      .eq('status', 'active')
      .neq('user_id', user.id)

    // ── Detect reactivation BEFORE making any changes ────────────────────
    // A reactivation is when the workspace was previously marked as 'completed'
    // by the owner, or the subscription was blocked/cancelled.
    const { data: existingSub } = await db
      .from('workspace_subscriptions')
      .select('status')
      .eq('workspace_id', final_workspace_id)
      .single()

    const { data: existingWs } = await supabase
      .from('workspaces')
      .select('workspace_status, name')
      .eq('id', final_workspace_id)
      .single()

    const prevSubStatus   = existingSub?.status as string | null | undefined
    const prevWsStatus    = existingWs?.workspace_status as string | null | undefined
    const teamName        = existingWs?.name || 'the team'

    // isReactivation = workspace was 'completed' OR subscription was 'cancelled'/'blocked'
    // FIX: restore/route.ts sets workspace_status to 'active' before payment, so prevWsStatus check fails.
    // Also, if a team has members and they are paying, it must be a reactivation (since ALREADY_ACTIVE blocks early renewals).
    const isReactivation  = members && members.length > 0

    console.log('[workspace/verify] Reactivation check:', {
      prevWsStatus,
      prevSubStatus,
      isReactivation,
      workspace_id,
    })

    const now = new Date().toISOString()

    // ── STEP 3: Activate workspace_subscriptions ──────────────────────────
    const { error: subUpdateError } = await db
      .from('workspace_subscriptions')
      .upsert(
        {
          workspace_id: final_workspace_id,
          owner_user_id:            user.id,
          razorpay_subscription_id,
          status:                   'active',
          billing_cycle_start:      billingCycleStart,
          billing_cycle_end:        billingCycleEnd,
          warning_start:            warningStart,
          warning_dismissed:        false,
          warning_dismissed_at:     null,
          grace_period_end:         gracePeriodEnd,
          ...(paymentMode ? { payment_mode: paymentMode } : {}),
          last_payment_at:          now,
          updated_at:               now,
        },
        { onConflict: 'workspace_id' },
      )

    if (subUpdateError) {
      console.error('[workspace/verify] Failed to update workspace_subscriptions:', subUpdateError)
      return Response.json({ error: 'DB_ERROR', message: 'Failed to activate workspace subscription.' }, { status: 500 })
    }

    // Keep the workspaces.workspace_status in sync — set to 'active'
    const { error: wsUpdateError } = await supabase
      .from('workspaces')
      .update({ workspace_status: 'active' })
      .eq('id', final_workspace_id)

    if (wsUpdateError) {
      console.error('[workspace/verify] Failed to update workspaces.workspace_status:', wsUpdateError)
    }

    // ── STEP 4: Record payment transaction ────────────────────────────────
    const { error: txnError } = await db
      .from('payment_transactions')
      .insert({
        user_id:                  user.id,
        product_type:             'workspace_plan',
        workspace_id:             final_workspace_id,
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

    // ── STEP 5: Post system message to workspace chat on reactivation ──────
    if (isReactivation) {
      const { error: msgError } = await supabase
        .from('messages')
        .insert({
          workspace_id: final_workspace_id,
          sender_id:    user.id,
          content:      '⚡ Workspace has been reactivated. All features restored.',
          type:         'system',
          created_at:   now,
        })
      if (msgError) {
        console.warn('[workspace/verify] System message insert failed (non-fatal):', msgError)
      }
    }

    // ── STEP 6: Notify all active workspace members in real-time ──────────
    // We already fetched members earlier.

    console.log('[workspace/verify] Members to notify:', members?.length ?? 0, membersError ? `(fetch error: ${JSON.stringify(membersError)})` : '')

    if (members && members.length > 0) {
      const memberNotifications = members.map((m: { user_id: string }) => {
        if (isReactivation) {
          // workspace_reactivated type → shows "See Workspace" button in the UI
          return {
            user_id:        m.user_id,
            type:           'workspace_reactivated',
            title:          'Team Reactivated 🚀',
            message:        `The owner of ${teamName} has re-activated the team.`,
            reference_id:   workspace_id,
            reference_type: 'workspace',
            is_read:        false,
            created_at:     now,
            action_data: {
              button_text:    'See Workspace',
              button_url:     `/active-team/${final_workspace_id}`,
              workspace_id:   final_workspace_id,
              workspace_name: teamName,
            },
          }
        } else {
          // Regular monthly renewal — just a system alert
          return {
            user_id:    m.user_id,
            type:       'system_alert',
            title:      'Workspace subscription renewed ✅',
            message:    `${teamName} subscription has been renewed. All features are active.`,
            is_read:    false,
            created_at: now,
          }
        }
      })

      const { error: notifInsertError } = await supabase
        .from('notifications')
        .insert(memberNotifications)

      if (notifInsertError) {
        // Log full error details — this was being swallowed silently before
        console.error(
          '[workspace/verify] FAILED to insert member notifications:',
          JSON.stringify(notifInsertError),
          '| isReactivation:', isReactivation,
          '| memberCount:', memberNotifications.length,
        )
      } else {
        console.log(
          '[workspace/verify] ✅ Sent', memberNotifications.length,
          isReactivation ? 'reactivation' : 'renewal',
          'notifications to members of workspace', final_workspace_id,
        )
      }
    }

    // ── STEP 7: Return success ────────────────────────────────────────────
    return Response.json({
      success:           true,
      workspace_id:      final_workspace_id,
      billing_cycle_end: billingCycleEnd,
      is_reactivation:   isReactivation,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[workspace/verify] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
