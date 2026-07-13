import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { razorpay, PLANS } from '@/lib/razorpay'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/workspace/subscribe
//
// Creates a Razorpay subscription for a workspace and returns the checkout
// payload. The requester must be the workspace owner.
//
// Body: { workspace_id: string, payment_mode: 'automatic' | 'manual' }
// ─────────────────────────────────────────────────────────────────────────────

interface SubscribeBody {
  workspace_id?: string
  workspace_data?: { name: string, tech_domain: string, project_type: string }
  payment_mode:  'automatic' | 'manual'
}

export async function POST(request: Request) {
  try {
    // ── STEP 1: Auth ──────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    let body: SubscribeBody
    try {
      body = (await request.json()) as SubscribeBody
    } catch {
      return Response.json({ error: 'INVALID_BODY', message: 'Request body must be valid JSON.' }, { status: 400 })
    }

    const { workspace_id, workspace_data, payment_mode } = body

    if (!workspace_id && !workspace_data) {
      return Response.json({ error: 'MISSING_FIELD', message: 'workspace_id or workspace_data is required.' }, { status: 400 })
    }

    if (payment_mode !== 'automatic' && payment_mode !== 'manual') {
      return Response.json(
        { error: 'INVALID_PAYMENT_MODE', message: 'payment_mode must be "automatic" or "manual".' },
        { status: 400 },
      )
    }

    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    // Resolve Clerk ID → Supabase user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, email, full_name')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    // ── STEP 2: Verify requester is workspace owner (if existing) ─────────
    let existingSub = null;
    let isCompletedWorkspace = false;

    if (workspace_id) {
      // First check workspace_members for active membership
      const { data: membership } = await supabase
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspace_id)
        .eq('user_id', user.id)
        .in('status', ['active', 'joined'])
        .maybeSingle()

      // For completed workspaces the owner must always be allowed through.
      // Fall back to checking if this user is the workspace creator.
      let isOwner = membership?.role === 'owner'
      if (!isOwner) {
        const { data: wsData } = await supabase
          .from('workspaces')
          .select('created_by, workspace_status')
          .eq('id', workspace_id)
          .single()
        if (wsData?.created_by === user.id) {
          isOwner = true
        } else if (!membership) {
          return Response.json(
            { error: 'NOT_MEMBER', message: 'You are not a member of this workspace.' },
            { status: 403 },
          )
        }
      }

      if (!isOwner) {
        return Response.json(
          { error: 'NOT_OWNER', message: 'Only the workspace owner can subscribe.' },
          { status: 403 },
        )
      }

      // ── STEP 3: Check existing subscription status ────────────────────────
      const { data: existingSubData } = await db
        .from('workspace_subscriptions')
        .select('status, razorpay_subscription_id, razorpay_customer_id')
        .eq('workspace_id', workspace_id)
        .single()
        
      existingSub = existingSubData;

      // Also fetch the workspace status to handle completed workspace reactivation
      const { data: wsInfo } = await supabase
        .from('workspaces')
        .select('workspace_status')
        .eq('id', workspace_id)
        .single()

      isCompletedWorkspace = wsInfo?.workspace_status === 'completed'

      // ALREADY_ACTIVE: only block if there is a *real paid* active subscription
      // AND the workspace is NOT in completed state (owner wanting to reactivate).
      if (
        existingSub?.status === 'active' &&
        existingSub?.razorpay_subscription_id &&
        !isCompletedWorkspace
      ) {
        return Response.json(
          { error: 'ALREADY_ACTIVE', message: 'This workspace already has an active subscription.' },
          { status: 409 },
        )
      }
    }

    // 'completed' workspaces are explicitly allowed to resubscribe — the owner marked the
    // project complete which stopped the billing cycle. They can now pay again
    // to start a fresh billing cycle. The verify endpoint restores workspace_status to 'active'.

    // ── STEP 4: Get or create Razorpay customer ───────────────────────────
    let customerId: string = (existingSub?.razorpay_customer_id as string | null) ?? ''

    if (!customerId) {
      // Check if user has a customer ID in developer subscriptions
      const { data: devSub } = await db
        .from('user_developer_subscriptions')
        .select('razorpay_customer_id')
        .eq('user_id', user.id)
        .maybeSingle()
      
      if (devSub?.razorpay_customer_id) {
        customerId = devSub.razorpay_customer_id
      } else {
        // Check if user has a customer ID from other workspaces
        const { data: wsSub } = await db
          .from('workspace_subscriptions')
          .select('razorpay_customer_id')
          .eq('owner_user_id', user.id)
          .limit(1)
          .maybeSingle()
          
        if (wsSub?.razorpay_customer_id) {
          customerId = wsSub.razorpay_customer_id
        }
      }
    }

    if (!customerId) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const customer = await razorpay.customers.create({
          name:          user.full_name ?? 'Workspace Owner',
          email:         user.email ?? '',
          contact:       '9999999999', // Provide dummy contact to ensure fail_existing: 0 works properly across API versions
          fail_existing: 0,
        }) as any
        customerId = customer.id
      } catch (custErr: any) {
        // If it STILL fails with 'customer already exists' and fail_existing didn't work
        if (custErr?.error?.description?.toLowerCase().includes('exist')) {
          // We can create a unique email variation or fetch from Razorpay (too expensive)
          // Easiest is to append timestamp to email to force creation if Razorpay acts up
          const parts = (user.email || 'user@example.com').split('@')
          const uniqueEmail = `${parts[0]}+${Date.now()}@${parts[1] || 'devocean.com'}`
          const customer = await razorpay.customers.create({
            name:          user.full_name ?? 'Workspace Owner',
            email:         uniqueEmail,
            contact:       '9999999999',
            fail_existing: 0,
          }) as any
          customerId = customer.id
        } else {
          throw custErr
        }
      }
    }

    // ── STEP 5: Create Razorpay subscription ──────────────────────────────
    // automatic → 120 months (~10 years), Razorpay auto-charges every cycle
    // manual    → 1 month only; owner must pay again each month
    const totalCount = payment_mode === 'automatic' ? 120 : 1

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const subscription = await razorpay.subscriptions.create({
      plan_id:         PLANS.workspace_plan.plan_id,
      customer_id:     customerId,
      quantity:        1,
      total_count:     totalCount,
      customer_notify: 1,
      notes: {
        workspace_id,
        owner_id:     user.id,
        user_id:      user.id,
        product:      'workspace_plan',
        plan_key:     'workspace_plan',
        payment_mode,
      },
    } as any) as any

    if (!subscription?.id) {
      throw new Error('Razorpay subscription creation returned no ID.')
    }

    // ── STEP 6: Save subscription ID to workspace_subscriptions ──────────
    if (workspace_id) {
      const { error: upsertError } = await db
        .from('workspace_subscriptions')
        .upsert(
          {
            workspace_id,
            owner_user_id:             user.id,
            razorpay_subscription_id:  subscription.id,
            razorpay_customer_id:      customerId,
            payment_mode,
            updated_at:                new Date().toISOString(),
          },
          { onConflict: 'workspace_id' },
        )

      if (upsertError) {
        console.error('[workspace/subscribe] DB upsert error:', upsertError)
        // Non-fatal — webhook will reconcile on payment.captured
      }
    }

    // ── STEP 7: Return checkout payload ───────────────────────────────────
    return Response.json({
      subscription_id: subscription.id,
      key_id:          process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      amount:          PLANS.workspace_plan.amount_paise,
      currency:        'INR',
      user_name:       user.full_name ?? '',
      user_email:      user.email ?? '',
      payment_mode,
      workspace_data, // Return to frontend to use in verify step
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
    
    console.error('[workspace/subscribe] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
