import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

// Cache valid workspace statuses
const VALID_WORKSPACE_STATUSES = new Set(['active', 'pending', 'completed'])

export async function GET() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabase = await createAdminClient()

    // ── Resolve Supabase user ID ───────────────────────────────────────────────
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('clerk_id', clerkId)
      .maybeSingle()
    
    if (userError || !user) {
      console.error('[collab/context] User lookup error:', userError)
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // ── Workspaces where the user is an owner ─────────────────────────────────
    // NOTE: We do NOT filter by workspace_status in the SQL query because
    // Supabase's `.in()` filter syntax for joined relations is version-dependent
    // and unreliable. We filter on the JS side instead (always safe).
    const { data: memberRows, error: memberError } = await supabase
      .from('workspace_members')
      .select(`
        role,
        status,
        workspace:workspaces!workspace_members_workspace_id_fkey(
          id, name, tech_domain, workspace_status, description, project_type
        )
      `)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .in('role', ['owner', 'admin'])

    if (memberError) {
      console.error('[collab/context] Workspace query error:', memberError)
      // Don't 500 — just return empty array so modal still opens
      return Response.json({
        success: true,
        existingWorkspaces: [],
        userProjects: []
      })
    }

    // JS-side filter on workspace_status (robust across all Supabase versions)
    const existingWorkspaces = (memberRows || [])
      .map(row => row.workspace)
      .filter((ws): ws is NonNullable<typeof ws> =>
        ws !== null &&
        ws !== undefined &&
        VALID_WORKSPACE_STATUSES.has((ws as any).workspace_status as string)
      )

    // ── User's projects ───────────────────────────────────────────────────────
    const { data: userProjects } = await supabase
      .from('projects')
      .select('id, title')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50) // Hard cap for performance

    return Response.json(
      {
        success: true,
        userFullName: user.full_name,
        existingWorkspaces,
        userProjects: userProjects || [],
      },
      {
        status: 200,
        headers: {
          // Short cache to prevent hammering under load (5s)
          'Cache-Control': 'private, max-age=5',
        },
      }
    )
  } catch (err) {
    console.error('[collab/context] Fatal error:', err)
    return Response.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

