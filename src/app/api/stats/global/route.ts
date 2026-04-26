import { createAdminClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const supabase = await createAdminClient()

    // Fetch in parallel for speed
    const [
      { count: teamsFormed, error: e1 },
      { count: projectsCount, error: e2 },
      { count: usersCount, error: e3 },
      { count: collabsCount, error: e4 }
    ] = await Promise.all([
      supabase.from('workspaces').select('*', { count: 'exact', head: true }).in('workspace_status', ['active', 'completed', 'pending']),
      supabase.from('projects').select('*', { count: 'exact', head: true }),
      supabase.from('users').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabase.from('collaboration_requests').select('*', { count: 'exact', head: true }).eq('status', 'accepted')
    ])

    // Logging errors for diagnostics if any query fails
    if (e1 || e2 || e3 || e4) {
      console.error('[API/STATS] Database query errors:', { e1, e2, e3, e4 })
    }

    return Response.json({
      success: true,
      stats: {
        teamsFormed: teamsFormed || 0,
        projectsCount: projectsCount || 0,
        usersCount: usersCount || 0,
        collabsCount: collabsCount || 0
      }
    })

  } catch (err) {
    console.error('[API/STATS] Unhandled exception:', err)
    return Response.json({ error: 'Internal Server Error', details: err instanceof Error ? err.message : String(err) }, { status: 500 })
  }
}

