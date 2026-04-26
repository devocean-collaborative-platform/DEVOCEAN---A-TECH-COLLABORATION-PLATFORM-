import { NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/analytics — Platform-wide statistics dashboard
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(): Promise<NextResponse> {
  try {
    await requireAdmin()
    const supabase = await getAdminSupabase()

    // Run all analytics queries in parallel
    const [
      usersResult,
      suspendedResult,
      newUsersResult,
      projectsResult,
      projectsByDomainResult,
      opinionsResult,
      workspacesResult,
      workspacesByStatusResult,
      reviewStatsResult,
      pendingReviewsResult,
      proUsersResult,
      notificationsResult,
    ] = await Promise.all([
      // Total users
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true }),

      // Suspended users
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('is_suspended', true),

      // New users this week (last 7 days)
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),

      // Total projects
      supabase
        .from('projects')
        .select('id', { count: 'exact', head: true }),

      // Projects grouped by domain (top 10)
      supabase
        .from('projects')
        .select('tech_domain')
        .limit(1000),

      // Total opinions
      supabase
        .from('opinions')
        .select('id', { count: 'exact', head: true }),

      // Total workspaces
      supabase
        .from('workspaces')
        .select('id', { count: 'exact', head: true }),

      // Workspaces by status
      supabase
        .from('workspaces')
        .select('workspace_status')
        .limit(5000),

      // Review stats (cached single row)
      supabase
        .from('platform_review_stats')
        .select('*')
        .limit(1)
        .single(),

      // Pending reviews count
      supabase
        .from('platform_reviews')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),

      // Pro/premium subscribers
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('subscription_tier', 'pro'),

      // Notification delivery (last 24h)
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    ])

    // Calculate projects by domain
    const projectsByDomain: Record<string, number> = {}
    if (projectsByDomainResult.data) {
      for (const p of projectsByDomainResult.data) {
        const d = p.tech_domain as string || 'unknown'
        projectsByDomain[d] = (projectsByDomain[d] || 0) + 1
      }
    }

    // Calculate workspaces by status
    const workspacesByStatus: Record<string, number> = {}
    if (workspacesByStatusResult.data) {
      for (const w of workspacesByStatusResult.data) {
        const s = (w as Record<string, unknown>).workspace_status as string || 'unknown'
        workspacesByStatus[s] = (workspacesByStatus[s] || 0) + 1
      }
    }

    const reviewStats = reviewStatsResult.data as Record<string, unknown> | null

    return NextResponse.json({
      users: {
        total: usersResult.count ?? 0,
        active: (usersResult.count ?? 0) - (suspendedResult.count ?? 0),
        suspended: suspendedResult.count ?? 0,
        new_this_week: newUsersResult.count ?? 0,
      },
      projects: {
        total: projectsResult.count ?? 0,
        by_domain: projectsByDomain,
      },
      opinions: {
        total: opinionsResult.count ?? 0,
      },
      workspaces: {
        total: workspacesResult.count ?? 0,
        by_status: workspacesByStatus,
      },
      reviews: {
        total: reviewStats?.total_reviews ?? 0,
        approved: reviewStats?.approved_reviews ?? 0,
        pending: pendingReviewsResult.count ?? 0,
        average_rating: reviewStats?.average_rating ?? 0,
        five_star: reviewStats?.five_star_count ?? 0,
        four_star: reviewStats?.four_star_count ?? 0,
        three_star: reviewStats?.three_star_count ?? 0,
        two_star: reviewStats?.two_star_count ?? 0,
        one_star: reviewStats?.one_star_count ?? 0,
      },
      revenue: {
        pro_subscribers: proUsersResult.count ?? 0,
      },
      notifications: {
        delivered_last_24h: notificationsResult.count ?? 0,
      },
    })

  } catch (err) {
    return handleAdminError(err)
  }
}

