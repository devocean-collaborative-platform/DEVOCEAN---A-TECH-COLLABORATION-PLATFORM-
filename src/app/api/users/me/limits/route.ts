import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

// Payment + plan tables not yet in generated Supabase types — typed escape hatch.
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as unknown as { from: (table: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/users/me/limits
// Returns complete gating limit status for the current user.
// Used by all feature-gate checks: collaboration, project upload, saved profiles.
// ─────────────────────────────────────────────────────────────────────────────

// ── Response shape ───────────────────────────────────────────────────────────

interface CollabLimits {
  used: number
  limit: number
  remaining: number
  limit_type: 'lifetime' | 'monthly' | 'unlimited'
  status: 'available' | 'last_request' | 'exhausted' | 'unlimited'
  resets_at: string | null
}

interface ProjectLimits {
  uploaded: number
  limit: number
  remaining: number
  limit_type: 'lifetime' | 'monthly' | 'unlimited'
  status: 'available' | 'last_project' | 'exhausted' | 'unlimited'
  resets_at: string | null
}

interface SavedProfileLimits {
  count: number
  limit: number
  can_save: boolean
}

interface LimitsResponse {
  plan: 'free' | 'pro' | 'admin'
  is_admin: boolean
  subscription_status: string
  billing_cycle_end: string | null
  days_until_renewal: number | null
  collaboration: CollabLimits
  projects: ProjectLimits
  saved_profiles: SavedProfileLimits
  can_send_collab: boolean
  can_upload_project: boolean
  can_save_profile: boolean
  has_verified_badge: boolean
  has_priority_search: boolean
}

// ── Plan constants ────────────────────────────────────────────────────────────
const FREE_COLLAB_LIFETIME_LIMIT = 3
const FREE_PROJECTS_LIFETIME_LIMIT = 3
const PRO_COLLAB_MONTHLY_LIMIT = 20
const PRO_PROJECTS_MONTHLY_LIMIT = 5
const FREE_SAVED_PROFILES_LIMIT = 0   // free = cannot save (no saved profiles feature)
const PRO_SAVED_PROFILES_LIMIT = -1   // -1 = unlimited

// ── Helper: collab status label ───────────────────────────────────────────────
function collabStatus(remaining: number): CollabLimits['status'] {
  if (remaining <= 0) return 'exhausted'
  if (remaining === 1) return 'last_request'
  return 'available'
}

// ── Helper: project status label ─────────────────────────────────────────────
function projectStatus(remaining: number): ProjectLimits['status'] {
  if (remaining <= 0) return 'exhausted'
  if (remaining === 1) return 'last_project'
  return 'available'
}

// ── Helper: days until date ───────────────────────────────────────────────────
function daysUntil(isoDate: string | null): number | null {
  if (!isoDate) return null
  const diff = new Date(isoDate).getTime() - Date.now()
  return diff > 0 ? Math.ceil(diff / (1000 * 60 * 60 * 24)) : 0
}

// ─────────────────────────────────────────────────────────────────────────────

export async function GET() {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const { userId: clerkUserId } = await auth()
  if (!clerkUserId) return unauthorizedResponse()

  const supabase = await createAdminClient()
  const db = paymentDb(supabase)

  // ── Resolve Clerk ID → Supabase UUID ──────────────────────────────────────
  const { data: userRow, error: userError } = await supabase
    .from('users')
    .select('id, subscription_tier, is_verified')
    .eq('clerk_id', clerkUserId)
    .single()

  if (userError || !userRow?.id) {
    return Response.json(
      { error: 'USER_NOT_FOUND', message: 'User record not found.' },
      { status: 404 }
    )
  }

  const supabaseUserId: string = userRow.id

  // ── Check admin status (mirrors /api/admin/check logic) ───────────────────
  const { data: adminAccount } = await supabase
    .from('admin_accounts')
    .select('admin_level')
    .eq('user_id', supabaseUserId)
    .eq('is_active', true)
    .maybeSingle()

  const isAdmin = !!adminAccount

  // ── Admin short-circuit → all limits unlimited ────────────────────────────
  if (isAdmin) {
    const adminResponse: LimitsResponse = {
      plan: 'admin',
      is_admin: true,
      subscription_status: 'active',
      billing_cycle_end: null,
      days_until_renewal: null,
      collaboration: {
        used: 0,
        limit: -1,
        remaining: -1,
        limit_type: 'unlimited',
        status: 'unlimited',
        resets_at: null,
      },
      projects: {
        uploaded: 0,
        limit: -1,
        remaining: -1,
        limit_type: 'unlimited',
        status: 'unlimited',
        resets_at: null,
      },
      saved_profiles: {
        count: 0,
        limit: -1,
        can_save: true,
      },
      can_send_collab: true,
      can_upload_project: true,
      can_save_profile: true,
      has_verified_badge: true,
      has_priority_search: true,
    }
    return Response.json(adminResponse, { status: 200 })
  }

  // ── Fetch subscription row ────────────────────────────────────────────────
  const { data: sub } = await db
    .from('user_subscriptions')
    .select(
      'plan_name, status, billing_cycle_start, billing_cycle_end, collab_sends_this_cycle, projects_uploaded_this_cycle'
    )
    .eq('user_id', supabaseUserId)
    .single()

  const planName: 'free' | 'pro' = (sub?.plan_name as 'free' | 'pro') ?? 'free'
  const subStatus: string = (sub?.status as string) ?? 'active'
  const billingCycleEnd: string | null = (sub?.billing_cycle_end as string | null) ?? null
  const billingCycleStart: string | null = (sub?.billing_cycle_start as string | null) ?? null

  // ─────────────────────────────────────────────────────────────────────────
  // FREE TIER — lifetime caps on accepted collabs + total projects
  // ─────────────────────────────────────────────────────────────────────────
  if (planName === 'free') {
    // Accepted collab requests sent (lifetime)
    const { count: acceptedCollabsLifetime } = await supabase
      .from('collaboration_requests')
      .select('id', { count: 'exact', head: true })
      .eq('sender_id', supabaseUserId)
      .eq('status', 'accepted')

    const collabUsed = acceptedCollabsLifetime ?? 0
    const collabRemaining = Math.max(0, FREE_COLLAB_LIFETIME_LIMIT - collabUsed)

    // Total projects uploaded (lifetime)
    const { count: projectsLifetime } = await supabase
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', supabaseUserId)

    const projectsUsed = projectsLifetime ?? 0
    const projectsRemaining = Math.max(0, FREE_PROJECTS_LIFETIME_LIMIT - projectsUsed)

    // Saved profiles count
    const { count: savedCount } = await supabase
      .from('saved_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', supabaseUserId)

    const response: LimitsResponse = {
      plan: 'free',
      is_admin: false,
      subscription_status: subStatus,
      billing_cycle_end: null,
      days_until_renewal: null,
      collaboration: {
        used: collabUsed,
        limit: FREE_COLLAB_LIFETIME_LIMIT,
        remaining: collabRemaining,
        limit_type: 'lifetime',
        status: collabStatus(collabRemaining),
        resets_at: null,
      },
      projects: {
        uploaded: projectsUsed,
        limit: FREE_PROJECTS_LIFETIME_LIMIT,
        remaining: projectsRemaining,
        limit_type: 'lifetime',
        status: projectStatus(projectsRemaining),
        resets_at: null,
      },
      saved_profiles: {
        count: savedCount ?? 0,
        limit: FREE_SAVED_PROFILES_LIMIT,
        can_save: false,
      },
      can_send_collab: collabRemaining > 0,
      can_upload_project: projectsRemaining > 0,
      can_save_profile: false,
      has_verified_badge: false,
      has_priority_search: false,
    }
    return Response.json(response, { status: 200 })
  }

  // ─────────────────────────────────────────────────────────────────────────
  // PRO TIER — monthly caps within current billing cycle
  // ─────────────────────────────────────────────────────────────────────────

  // Accepted collab requests this billing cycle
  let collabUsedPro = (sub?.collab_sends_this_cycle as number | null) ?? 0

  // Cross-check against collaboration_requests in case cycle counter is stale
  if (billingCycleStart) {
    const { count: acceptedThisCycle } = await supabase
      .from('collaboration_requests')
      .select('id', { count: 'exact', head: true })
      .eq('sender_id', supabaseUserId)
      .eq('status', 'accepted')
      .gte('created_at', billingCycleStart)

    // Use the higher of the two values to be conservative
    collabUsedPro = Math.max(collabUsedPro, acceptedThisCycle ?? 0)
  }

  const collabRemainingPro = Math.max(0, PRO_COLLAB_MONTHLY_LIMIT - collabUsedPro)

  // Projects uploaded this billing cycle
  let projectsUsedPro = (sub?.projects_uploaded_this_cycle as number | null) ?? 0

  if (billingCycleStart) {
    const { count: uploadsThisCycle } = await db
      .from('project_upload_tracker')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', supabaseUserId)
      .gte('uploaded_at', billingCycleStart)

    projectsUsedPro = Math.max(projectsUsedPro, uploadsThisCycle ?? 0)
  }

  const projectsRemainingPro = Math.max(0, PRO_PROJECTS_MONTHLY_LIMIT - projectsUsedPro)

  // Saved profiles (unlimited for Pro)
  const { count: savedCountPro } = await supabase
    .from('saved_profiles')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', supabaseUserId)

  const proResponse: LimitsResponse = {
    plan: 'pro',
    is_admin: false,
    subscription_status: subStatus,
    billing_cycle_end: billingCycleEnd,
    days_until_renewal: daysUntil(billingCycleEnd),
    collaboration: {
      used: collabUsedPro,
      limit: PRO_COLLAB_MONTHLY_LIMIT,
      remaining: collabRemainingPro,
      limit_type: 'monthly',
      status: collabStatus(collabRemainingPro),
      resets_at: billingCycleEnd,
    },
    projects: {
      uploaded: projectsUsedPro,
      limit: PRO_PROJECTS_MONTHLY_LIMIT,
      remaining: projectsRemainingPro,
      limit_type: 'monthly',
      status: projectStatus(projectsRemainingPro),
      resets_at: billingCycleEnd,
    },
    saved_profiles: {
      count: savedCountPro ?? 0,
      limit: PRO_SAVED_PROFILES_LIMIT,
      can_save: true,
    },
    can_send_collab: collabRemainingPro > 0,
    can_upload_project: projectsRemainingPro > 0,
    can_save_profile: true,
    has_verified_badge: true,
    has_priority_search: true,
  }
  return Response.json(proResponse, { status: 200 })
}

