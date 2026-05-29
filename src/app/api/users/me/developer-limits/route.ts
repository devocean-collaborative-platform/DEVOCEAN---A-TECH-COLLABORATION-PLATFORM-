import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// Response types
// ─────────────────────────────────────────────────────────────────────────────

interface UsageBlock {
  used:       number
  /** null = unlimited */
  limit:      number | null
  /** null = unlimited */
  remaining:  number | null
  resets_at:  string | null
}

interface FeatureFlags {
  direct_message:       boolean
  unlimited_projects:   boolean
  unlimited_proposals:  boolean
  priority_search:      boolean
  verified_badge:       boolean
  github_sync:          boolean
  save_profiles:        boolean
}

interface DeveloperLimitsResponse {
  plan:               'developer_free' | 'developer_pro'
  status:             string
  billing_cycle_end:  string | null
  projects:           UsageBlock
  proposals:          UsageBlock
  features:           FeatureFlags
}

// ── Free-tier hard limits ─────────────────────────────────────────────────────
const FREE_PROJECT_LIMIT   = 2
const FREE_PROPOSAL_LIMIT  = 10

// ── Helper: first day of next calendar month (ISO string) ─────────────────────
function firstOfNextMonth(): string {
  const d = new Date()
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString()
}

// ── Feature flags for each plan ───────────────────────────────────────────────
const FREE_FEATURES: FeatureFlags = {
  direct_message:       false,
  unlimited_projects:   false,
  unlimited_proposals:  false,
  priority_search:      false,
  verified_badge:       false,
  github_sync:          false,
  save_profiles:        false,
}

const PRO_FEATURES: FeatureFlags = {
  direct_message:       true,
  unlimited_projects:   true,
  unlimited_proposals:  true,
  priority_search:      true,
  verified_badge:       true,
  github_sync:          true,
  save_profiles:        true,
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/users/me/developer-limits
//
// Returns the current user's plan, usage counters, and feature flags.
// Used by every feature-gate check on the developer side of the app.
// ─────────────────────────────────────────────────────────────────────────────

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    // ── Resolve Clerk ID → Supabase user ──────────────────────────────────
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json(
        { error: 'USER_NOT_FOUND', message: 'User record not found.' },
        { status: 404 },
      )
    }

    // ── Fetch subscription row + plan metadata in one join ─────────────────
    const { data: sub } = await db
      .from('user_developer_subscriptions')
      .select(`
        plan_key,
        status,
        billing_cycle_start,
        billing_cycle_end,
        projects_uploaded_this_cycle,
        proposals_submitted_this_cycle,
        subscription_plans (
          feat_direct_message,
          feat_unlimited_projects,
          feat_unlimited_proposals,
          feat_priority_search,
          feat_verified_badge,
          feat_github_sync,
          feat_save_profiles,
          monthly_project_limit,
          monthly_proposal_limit
        )
      `)
      .eq('user_id', user.id)
      .single()

    // If no subscription row exists yet, treat as developer_free
    const planKey: 'developer_free' | 'developer_pro' =
      (sub?.plan_key as 'developer_free' | 'developer_pro') ?? 'developer_free'
    const status: string     = (sub?.status as string) ?? 'active'
    const cycleEnd: string | null = (sub?.billing_cycle_end as string | null) ?? null

    // ─────────────────────────────────────────────────────────────────────
    // DEVELOPER PRO — unlimited projects & proposals
    // ─────────────────────────────────────────────────────────────────────
    if (planKey === 'developer_pro' && status === 'active') {
      const projectsUsed   = (sub?.projects_uploaded_this_cycle  as number) ?? 0
      const proposalsUsed  = (sub?.proposals_submitted_this_cycle as number) ?? 0

      // Pull feature flags from the joined plan row if available, fall back
      // to the hard-coded PRO_FEATURES constant.
      const sp = sub?.subscription_plans as Record<string, boolean | number | null> | null

      const features: FeatureFlags = sp
        ? {
            direct_message:       Boolean(sp.feat_direct_message),
            unlimited_projects:   Boolean(sp.feat_unlimited_projects),
            unlimited_proposals:  Boolean(sp.feat_unlimited_proposals),
            priority_search:      Boolean(sp.feat_priority_search),
            verified_badge:       Boolean(sp.feat_verified_badge),
            github_sync:          Boolean(sp.feat_github_sync),
            save_profiles:        Boolean(sp.feat_save_profiles),
          }
        : PRO_FEATURES

      const response: DeveloperLimitsResponse = {
        plan:              'developer_pro',
        status,
        billing_cycle_end: cycleEnd,
        projects: {
          used:      projectsUsed,
          limit:     null,      // unlimited
          remaining: null,      // unlimited
          resets_at: cycleEnd,
        },
        proposals: {
          used:      proposalsUsed,
          limit:     null,      // unlimited
          remaining: null,      // unlimited
          resets_at: cycleEnd,
        },
        features,
      }

      return Response.json(response, { status: 200 })
    }

    // ─────────────────────────────────────────────────────────────────────
    // DEVELOPER FREE (or cancelled/expired Pro)
    // Monthly counters tracked on user_developer_subscriptions;
    // reset on the 1st of each calendar month for free users.
    // ─────────────────────────────────────────────────────────────────────

    // Counters: use the DB cycle values if present, otherwise count live from
    // the projects table so new free users without a subscription row still
    // get accurate numbers.
    let projectsUsed  = (sub?.projects_uploaded_this_cycle  as number | null) ?? null
    let proposalsUsed = (sub?.proposals_submitted_this_cycle as number | null) ?? null

    if (projectsUsed === null) {
      // Count projects uploaded since the start of the current calendar month
      const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString()
      const { count: liveCount } = await supabase
        .from('projects')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', monthStart)
      projectsUsed = liveCount ?? 0
    }

    if (proposalsUsed === null) {
      proposalsUsed = 0
    }

    const projectsRemaining  = Math.max(0, FREE_PROJECT_LIMIT  - projectsUsed)
    const proposalsRemaining = Math.max(0, FREE_PROPOSAL_LIMIT - proposalsUsed)
    const resetsAt           = firstOfNextMonth()

    const response: DeveloperLimitsResponse = {
      plan:              'developer_free',
      status,
      billing_cycle_end: null,
      projects: {
        used:      projectsUsed,
        limit:     FREE_PROJECT_LIMIT,
        remaining: projectsRemaining,
        resets_at: resetsAt,
      },
      proposals: {
        used:      proposalsUsed,
        limit:     FREE_PROPOSAL_LIMIT,
        remaining: proposalsRemaining,
        resets_at: resetsAt,
      },
      features: FREE_FEATURES,
    }

    return Response.json(response, { status: 200 })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[developer-limits] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
