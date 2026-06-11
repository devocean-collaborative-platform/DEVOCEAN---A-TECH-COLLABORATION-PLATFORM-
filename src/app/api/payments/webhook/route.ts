import { createAdminClient } from '@/lib/supabase/server'
import { verifyWebhookSignature } from '@/lib/razorpay'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/webhook
//
// Receives ALL Razorpay webhook events for DevOcean.
// Routes to the correct handler based on subscription notes.product
// ('developer_pro' | 'workspace_plan').
//
// IMPORTANT: always returns 200 to prevent Razorpay from retrying on
// application-level errors. Signature failures still return 400.
// ─────────────────────────────────────────────────────────────────────────────

// ── Razorpay entity shapes ────────────────────────────────────────────────────

interface RazorpayNotes {
  user_id?:      string
  workspace_id?: string
  product?:      string
  plan_key?:     string
  payment_mode?: string
  owner_id?:     string
  [key: string]: string | undefined
}

interface RazorpaySubscriptionEntity {
  id:            string
  plan_id:       string
  status:        string
  current_start: number   // UNIX timestamp
  current_end:   number   // UNIX timestamp
  notes:         RazorpayNotes
  customer_id?:  string
}

interface RazorpayPaymentEntity {
  id:          string
  amount:      number
  currency:    string
  status:      string
  order_id?:   string
  customer_id?: string
}

interface RazorpayWebhookPayload {
  subscription?: { entity: RazorpaySubscriptionEntity }
  payment?:      { entity: RazorpayPaymentEntity }
}

interface RazorpayWebhookEvent {
  event:   string
  payload: RazorpayWebhookPayload
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function unixToISO(unix: number): string {
  return new Date(unix * 1000).toISOString()
}

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
}

function subDays(isoDate: string, days: number): string {
  return new Date(new Date(isoDate).getTime() - days * 24 * 60 * 60 * 1000).toISOString()
}

function addDays(isoDate: string, days: number): string {
  return new Date(new Date(isoDate).getTime() + days * 24 * 60 * 60 * 1000).toISOString()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyDb = { from: (table: string) => any }

function anyDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): AnyDb {
  return supabase as unknown as AnyDb
}

// ─────────────────────────────────────────────────────────────────────────────
// EVENT HANDLERS
// ─────────────────────────────────────────────────────────────────────────────

// ── subscription.charged ─────────────────────────────────────────────────────

async function handleDevProCharged(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  sub: RazorpaySubscriptionEntity,
  payment: RazorpayPaymentEntity | undefined,
): Promise<void> {
  const db = anyDb(supabase)
  const now = new Date().toISOString()

  const billingCycleStart = unixToISO(sub.current_start)
  const billingCycleEnd   = unixToISO(sub.current_end)

  // Renewal: activate subscription and reset monthly counters
  const { error: subError } = await db
    .from('user_developer_subscriptions')
    .update({
      status:                        'active',
      billing_cycle_start:           billingCycleStart,
      billing_cycle_end:             billingCycleEnd,
      projects_uploaded_this_cycle:  0,
      proposals_submitted_this_cycle: 0,
      updated_at:                    now,
    })
    .eq('razorpay_subscription_id', sub.id)

  if (subError) {
    console.error('[webhook] handleDevProCharged: sub update failed', subError)
  }

  // Keep users table in sync
  const userId = sub.notes?.user_id
  if (userId) {
    await supabase
      .from('users')
      .update({ developer_plan: 'developer_pro', updated_at: now })
      .eq('id', userId)
  }

  // Record payment transaction
  await db
    .from('payment_transactions')
    .insert({
      user_id:                  userId ?? null,
      product_type:             'developer_pro',
      razorpay_payment_id:      payment?.id ?? null,
      razorpay_subscription_id: sub.id,
      amount_paise:             payment?.amount ?? 9900,
      currency:                 payment?.currency ?? 'INR',
      status:                   'captured',
      covers_cycle_start:       billingCycleStart,
      covers_cycle_end:         billingCycleEnd,
      captured_at:              now,
    })

  // In-app notification
  if (userId) {
    await supabase
      .from('notifications')
      .insert({
        user_id:    userId,
        type:       'system_alert',
        title:      'Developer Pro renewed ✅',
        message:    `Your Developer Pro subscription has been renewed until ${new Date(billingCycleEnd).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.`,
        is_read:    false,
        created_at: now,
      })
  }
}

async function handleWorkspaceCharged(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  sub: RazorpaySubscriptionEntity,
  payment: RazorpayPaymentEntity | undefined,
): Promise<void> {
  const db = anyDb(supabase)
  const now = new Date().toISOString()

  const workspaceId     = sub.notes?.workspace_id
  const ownerId         = sub.notes?.owner_id ?? sub.notes?.user_id

  if (!workspaceId) {
    console.warn('[webhook] handleWorkspaceCharged: no workspace_id in notes', sub.id)
    return
  }

  const billingCycleStart = unixToISO(sub.current_start)
  const billingCycleEnd   = unixToISO(sub.current_end)
  const warningStart      = subDays(billingCycleEnd, 7)
  const gracePeriodEnd    = addDays(billingCycleEnd, 5)

  // Workspace renewed: reset warning state, extend cycle dates
  const { error: subError } = await db
    .from('workspace_subscriptions')
    .update({
      status:            'active',
      billing_cycle_start: billingCycleStart,
      billing_cycle_end:  billingCycleEnd,
      warning_start:      warningStart,
      grace_period_end:   gracePeriodEnd,
      warning_dismissed:  false,
      warning_dismissed_at: null,
      last_payment_at:    now,
      updated_at:         now,
    })
    .eq('razorpay_subscription_id', sub.id)

  if (subError) {
    console.error('[webhook] handleWorkspaceCharged: sub update failed', subError)
  }

  // Check if it's a reactivation
  const { data: currentWs } = await db.from('workspaces').select('name, workspace_status').eq('id', workspaceId).single()
  const isReactivation = currentWs?.workspace_status === 'completed'

  // Keep workspaces table in sync
  await supabase
    .from('workspaces')
    .update({ workspace_status: 'active' })
    .eq('id', workspaceId)

  // Reactivation Notifications
  if (isReactivation && currentWs) {
    const { data: members } = await supabase
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', workspaceId)
      .eq('status', 'active')
      .neq('user_id', ownerId) // Exclude owner if we only want to notify members, or we can include owner. The prompt says "send real-time notification to members".

    if (members && members.length > 0) {
      const notifs = members.map((m: any) => ({
        user_id: m.user_id,
        type: 'workspace_reactivated',
        title: 'Team Reactivated 🚀',
        message: `The owner of the team ${currentWs.name} re-activated the team.`,
        reference_id: workspaceId,
        reference_type: 'workspace',
        is_read: false,
        created_at: now,
        action_data: {
          button_text: 'See Workspace',
          button_url: `/active-team/${workspaceId}`
        }
      }))
      await supabase.from('notifications').insert(notifs)
    }
  }

  // Record payment transaction
  await db
    .from('payment_transactions')
    .insert({
      user_id:                  ownerId ?? null,
      product_type:             'workspace_plan',
      workspace_id:             workspaceId,
      razorpay_payment_id:      payment?.id ?? null,
      razorpay_subscription_id: sub.id,
      amount_paise:             payment?.amount ?? 39900,
      currency:                 payment?.currency ?? 'INR',
      status:                   'captured',
      covers_cycle_start:       billingCycleStart,
      covers_cycle_end:         billingCycleEnd,
      captured_at:              now,
    })

  // Notify workspace owner
  if (ownerId) {
    await supabase
      .from('notifications')
      .insert({
        user_id:    ownerId,
        type:       'system_alert',
        title:      'Workspace subscription renewed ✅',
        message:    `Your workspace subscription has been renewed until ${new Date(billingCycleEnd).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.`,
        is_read:    false,
        created_at: now,
      })
  }
}

// ── subscription.payment_failed ───────────────────────────────────────────────

async function handleDevProPaymentFailed(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  sub: RazorpaySubscriptionEntity,
  payment: RazorpayPaymentEntity | undefined,
): Promise<void> {
  const db = anyDb(supabase)
  const now          = new Date().toISOString()
  const gracePeriodEnd = daysFromNow(7)
  const userId       = sub.notes?.user_id

  // Move to grace period — user retains access for 7 days
  const { error: subError } = await db
    .from('user_developer_subscriptions')
    .update({
      status:          'grace_period',
      grace_period_end: gracePeriodEnd,
      updated_at:      now,
    })
    .eq('razorpay_subscription_id', sub.id)

  if (subError) {
    console.error('[webhook] handleDevProPaymentFailed: sub update failed', subError)
  }

  // Insert failed transaction record
  if (payment) {
    await db
      .from('payment_transactions')
      .insert({
        user_id:                  userId ?? null,
        product_type:             'developer_pro',
        razorpay_payment_id:      payment.id,
        razorpay_subscription_id: sub.id,
        amount_paise:             payment.amount,
        currency:                 payment.currency,
        status:                   'failed',
        captured_at:              now,
      })
  }

  // Notify user
  if (userId) {
    await supabase
      .from('notifications')
      .insert({
        user_id:    userId,
        type:       'system_alert',
        title:      'Developer Pro payment failed ⚠️',
        message:    'Your Developer Pro payment failed. Please update your payment method. You have a 7-day grace period before your account is downgraded.',
        is_read:    false,
        created_at: now,
      })
  }
}

async function handleWorkspacePaymentFailed(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  sub: RazorpaySubscriptionEntity,
  payment: RazorpayPaymentEntity | undefined,
): Promise<void> {
  const db          = anyDb(supabase)
  const now         = new Date().toISOString()
  const workspaceId = sub.notes?.workspace_id
  const ownerId     = sub.notes?.owner_id ?? sub.notes?.user_id

  // Insert failed transaction record (grace period is handled by cron when cycle ends)
  if (payment && workspaceId) {
    await db
      .from('payment_transactions')
      .insert({
        user_id:                  ownerId ?? null,
        product_type:             'workspace_plan',
        workspace_id:             workspaceId,
        razorpay_payment_id:      payment.id,
        razorpay_subscription_id: sub.id,
        amount_paise:             payment.amount,
        currency:                 payment.currency,
        status:                   'failed',
        captured_at:              now,
      })
  }

  // Notify workspace owner
  if (ownerId) {
    await supabase
      .from('notifications')
      .insert({
        user_id:    ownerId,
        type:       'system_alert',
        title:      'Workspace payment failed ⚠️',
        message:    'Your workspace subscription payment failed. Please renew within 5 days of your billing cycle end to avoid workspace suspension.',
        is_read:    false,
        created_at: now,
      })
  }
}

// ── subscription.cancelled ────────────────────────────────────────────────────

async function handleDevProCancelled(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  sub: RazorpaySubscriptionEntity,
): Promise<void> {
  const db     = anyDb(supabase)
  const now    = new Date().toISOString()
  const userId = sub.notes?.user_id

  // Mark cancelled — user retains access until billing_cycle_end (at-period-end cancel)
  const { error: subError } = await db
    .from('user_developer_subscriptions')
    .update({
      status:       'cancelled',
      cancelled_at: now,
      updated_at:   now,
    })
    .eq('razorpay_subscription_id', sub.id)

  if (subError) {
    console.error('[webhook] handleDevProCancelled: sub update failed', subError)
  }

  // Notify user
  if (userId) {
    await supabase
      .from('notifications')
      .insert({
        user_id:    userId,
        type:       'system_alert',
        title:      'Developer Pro cancelled',
        message:    'Your Developer Pro subscription has been cancelled. You will retain access until the end of your current billing period.',
        is_read:    false,
        created_at: now,
      })
  }
}

async function handleWorkspaceCancelled(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  sub: RazorpaySubscriptionEntity,
): Promise<void> {
  const db          = anyDb(supabase)
  const now         = new Date().toISOString()
  const workspaceId = sub.notes?.workspace_id
  const ownerId     = sub.notes?.owner_id ?? sub.notes?.user_id

  // Mark cancelled — access remains until billing_cycle_end
  const { error: subError } = await db
    .from('workspace_subscriptions')
    .update({
      status:     'cancelled',
      updated_at: now,
    })
    .eq('razorpay_subscription_id', sub.id)

  if (subError) {
    console.error('[webhook] handleWorkspaceCancelled: sub update failed', subError)
  }

  // Notify workspace owner
  if (ownerId) {
    // Fetch billing_cycle_end for a helpful message
    const { data: subRecord } = await db
      .from('workspace_subscriptions')
      .select('billing_cycle_end')
      .eq('workspace_id', workspaceId ?? '')
      .single()

    const until = subRecord?.billing_cycle_end
      ? ` Access continues until ${new Date(subRecord.billing_cycle_end as string).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.`
      : ''

    await supabase
      .from('notifications')
      .insert({
        user_id:    ownerId,
        type:       'system_alert',
        title:      'Workspace subscription cancelled',
        message:    `Your workspace subscription has been cancelled.${until}`,
        is_read:    false,
        created_at: now,
      })
  }
}

// ── subscription.halted ───────────────────────────────────────────────────────

async function handleDevProHalted(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  sub: RazorpaySubscriptionEntity,
): Promise<void> {
  const db     = anyDb(supabase)
  const now    = new Date().toISOString()
  const userId = sub.notes?.user_id

  // Expire subscription
  const { error: subError } = await db
    .from('user_developer_subscriptions')
    .update({
      status:     'expired',
      updated_at: now,
    })
    .eq('razorpay_subscription_id', sub.id)

  if (subError) {
    console.error('[webhook] handleDevProHalted: sub update failed', subError)
  }

  // Downgrade user to free tier
  if (userId) {
    await supabase
      .from('users')
      .update({
        developer_plan: 'developer_free',
        is_verified:    false,
        updated_at:     now,
      })
      .eq('id', userId)

    await supabase
      .from('notifications')
      .insert({
        user_id:    userId,
        type:       'system_alert',
        title:      'Developer Pro subscription ended',
        message:    'Your Developer Pro subscription has ended after repeated payment failures. You have been downgraded to the free plan. Resubscribe anytime to regain access.',
        is_read:    false,
        created_at: now,
      })
  }
}

async function handleWorkspaceHalted(
  supabase: Awaited<ReturnType<typeof createAdminClient>>,
  sub: RazorpaySubscriptionEntity,
): Promise<void> {
  const db          = anyDb(supabase)
  const now         = new Date().toISOString()
  const workspaceId = sub.notes?.workspace_id

  if (!workspaceId) {
    console.warn('[webhook] handleWorkspaceHalted: no workspace_id in notes', sub.id)
    return
  }

  // Block workspace
  const { error: subError } = await db
    .from('workspace_subscriptions')
    .update({
      status:     'blocked',
      updated_at: now,
    })
    .eq('razorpay_subscription_id', sub.id)

  if (subError) {
    console.error('[webhook] handleWorkspaceHalted: sub update failed', subError)
  }

  // Reflect on workspaces table
  await supabase
    .from('workspaces')
    .update({ workspace_status: 'blocked' })
    .eq('id', workspaceId)

  // Notify ALL active workspace members
  const { data: members } = await supabase
    .from('workspace_members')
    .select('user_id')
    .eq('workspace_id', workspaceId)
    .eq('status', 'active')

  if (members && members.length > 0) {
    const memberNotifications = members.map((m: { user_id: string }) => ({
      user_id:    m.user_id,
      type:       'system_alert',
      title:      'Workspace suspended 🚫',
      message:    'This workspace has been suspended due to payment failure. The owner must renew the subscription to restore access.',
      is_read:    false,
      created_at: now,
    }))

    await supabase
      .from('notifications')
      .insert(memberNotifications)
      .then(({ error }) => {
        if (error) console.warn('[webhook] handleWorkspaceHalted: member notification insert failed', error)
      })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN HANDLER
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: Request): Promise<Response> {
  // ── STEP 1: Read raw body + verify webhook signature ──────────────────────
  const rawBody = await request.text()
  const sig     = request.headers.get('x-razorpay-signature')

  if (!sig) {
    console.warn('[webhook] Missing x-razorpay-signature header')
    return Response.json({ error: 'Missing signature' }, { status: 400 })
  }

  if (!verifyWebhookSignature(rawBody, sig)) {
    console.warn('[webhook] Signature verification failed')
    return Response.json({ error: 'Invalid signature' }, { status: 400 })
  }

  // ── STEP 2: Parse event ───────────────────────────────────────────────────
  let parsed: RazorpayWebhookEvent
  try {
    parsed = JSON.parse(rawBody) as RazorpayWebhookEvent
  } catch {
    console.error('[webhook] Failed to parse webhook body')
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const { event, payload } = parsed
  const sub     = payload?.subscription?.entity
  const payment = payload?.payment?.entity

  // ── STEP 3: Determine product from subscription notes ─────────────────────
  const product = sub?.notes?.product

  console.info('[webhook] Event received:', event, '| product:', product ?? 'unknown', '| sub.id:', sub?.id ?? 'n/a')

  // ── STEP 4: Route to handler ──────────────────────────────────────────────
  try {
    const supabase = await createAdminClient()

    switch (event) {
      // ── subscription.charged ──────────────────────────────────────────────
      case 'subscription.charged': {
        if (!sub) {
          console.warn('[webhook] subscription.charged: no subscription entity')
          break
        }
        if (product === 'developer_pro') {
          await handleDevProCharged(supabase, sub, payment)
        } else if (product === 'workspace_plan') {
          await handleWorkspaceCharged(supabase, sub, payment)
        } else {
          console.warn('[webhook] subscription.charged: unknown product', product)
        }
        break
      }

      // ── subscription.payment_failed ───────────────────────────────────────
      case 'subscription.payment_failed': {
        if (!sub) {
          console.warn('[webhook] subscription.payment_failed: no subscription entity')
          break
        }
        if (product === 'developer_pro') {
          await handleDevProPaymentFailed(supabase, sub, payment)
        } else if (product === 'workspace_plan') {
          await handleWorkspacePaymentFailed(supabase, sub, payment)
        } else {
          console.warn('[webhook] subscription.payment_failed: unknown product', product)
        }
        break
      }

      // ── subscription.cancelled ────────────────────────────────────────────
      case 'subscription.cancelled': {
        if (!sub) {
          console.warn('[webhook] subscription.cancelled: no subscription entity')
          break
        }
        if (product === 'developer_pro') {
          await handleDevProCancelled(supabase, sub)
        } else if (product === 'workspace_plan') {
          await handleWorkspaceCancelled(supabase, sub)
        } else {
          console.warn('[webhook] subscription.cancelled: unknown product', product)
        }
        break
      }

      // ── subscription.halted ───────────────────────────────────────────────
      case 'subscription.halted': {
        if (!sub) {
          console.warn('[webhook] subscription.halted: no subscription entity')
          break
        }
        if (product === 'developer_pro') {
          await handleDevProHalted(supabase, sub)
        } else if (product === 'workspace_plan') {
          await handleWorkspaceHalted(supabase, sub)
        } else {
          console.warn('[webhook] subscription.halted: unknown product', product)
        }
        break
      }

      // ── Unhandled events (log only) ───────────────────────────────────────
      default: {
        console.info('[webhook] Unhandled event type:', event)
        break
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    // Log but still return 200 — prevents Razorpay from retrying on logic errors
    console.error('[webhook] Unhandled exception during event processing:', message, '| event:', event)
  }

  // ── STEP 5: Always return 200 ─────────────────────────────────────────────
  return Response.json({ received: true }, { status: 200 })
}
