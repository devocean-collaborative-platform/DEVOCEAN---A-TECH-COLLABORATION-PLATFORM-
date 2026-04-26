import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

// Payment tables not yet in generated Supabase types — typed escape hatch.
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as unknown as { from: (table: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/payments/status
// Returns the current user's subscription status, usage, and plan limits.
// Used by the frontend to render usage meters and upgrade prompts.
// ─────────────────────────────────────────────────────────────────────────────

interface SubscriptionStatusResponse {
  plan: 'free' | 'pro'
  status: string
  billing_cycle_end: string | null
  collab_sends_used: number
  collab_sends_limit: number
  projects_uploaded: number
  projects_limit: number
  days_until_renewal: number | null
}

export async function GET() {
  // ── 1. Auth ───────────────────────────────────────────────────────────────
  const { userId: authUserId } = await auth()
  if (!authUserId) return unauthorizedResponse()

  const supabaseRaw = await createAdminClient()
  const db = paymentDb(supabaseRaw)

  // ── 2. Get user ───────────────────────────────────────────────────────────
  const { data: user, error: userError } = await supabaseRaw
    .from('users')
    .select('id')
    .eq('clerk_id', authUserId)
    .single()

  if (userError || !user?.id) {
    return Response.json(
      { error: 'USER_NOT_FOUND', message: 'User record not found.' },
      { status: 404 }
    )
  }

  // ── 3. Get subscription row ───────────────────────────────────────────────
  const { data: sub, error: subError } = await db
    .from('user_subscriptions')
    .select(
      'plan_name, status, billing_cycle_end, collab_sends_this_cycle, projects_uploaded_this_cycle'
    )
    .eq('user_id', user.id)
    .single()

  if (subError || !sub) {
    // Return safe free-tier defaults if no subscription row found
    const fallback: SubscriptionStatusResponse = {
      plan: 'free',
      status: 'active',
      billing_cycle_end: null,
      collab_sends_used: 0,
      collab_sends_limit: 5,
      projects_uploaded: 0,
      projects_limit: 2,
      days_until_renewal: null,
    }
    return Response.json(fallback, { status: 200 })
  }

  // ── 4. Get plan limits from subscription_plans table ──────────────────────
  const { data: planRow } = await db
    .from('subscription_plans')
    .select('collab_requests_monthly_limit, project_uploads_monthly_limit')
    .eq('name', sub.plan_name as string)
    .single()

  // Fallback limits if plan row not found
  const isPro = (sub.plan_name as string) === 'pro'
  const collabLimit: number =
    (planRow?.collab_requests_monthly_limit as number | null) ?? (isPro ? 999 : 5)
  const projectsLimit: number =
    (planRow?.project_uploads_monthly_limit as number | null) ?? (isPro ? 999 : 2)

  // ── 5. Calculate days until renewal ───────────────────────────────────────
  let daysUntilRenewal: number | null = null

  if (sub.billing_cycle_end) {
    const cycleEnd = new Date(sub.billing_cycle_end as string)
    const now = new Date()
    const diffMs = cycleEnd.getTime() - now.getTime()
    daysUntilRenewal = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0
  }

  // ── 6. Build + return response ────────────────────────────────────────────
  const response: SubscriptionStatusResponse = {
    plan: (sub.plan_name as 'free' | 'pro') ?? 'free',
    status: (sub.status as string) ?? 'active',
    billing_cycle_end: (sub.billing_cycle_end as string | null) ?? null,
    collab_sends_used: (sub.collab_sends_this_cycle as number) ?? 0,
    collab_sends_limit: collabLimit,
    projects_uploaded: (sub.projects_uploaded_this_cycle as number) ?? 0,
    projects_limit: projectsLimit,
    days_until_renewal: daysUntilRenewal,
  }

  return Response.json(response, { status: 200 })
}

