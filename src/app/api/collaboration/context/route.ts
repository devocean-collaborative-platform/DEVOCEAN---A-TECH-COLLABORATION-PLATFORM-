import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

export async function GET() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabase = await createAdminClient()

    // Resolve Supabase user ID
    const { data: user } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (!user) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // Workspaces where the user is an active member with 'owner' role
    const { data: memberRows, error: memberError } = await supabase
      .from('workspace_members')
      .select(`
        role,
        status,
        workspace:workspaces!inner(id, name, tech_domain, workspace_status)
      `)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .eq('role', 'owner')
      .in('workspaces.workspace_status', ['active', 'pending', 'completed'])

    if (memberError) {
      console.error('[collab/context] query error:', memberError)
      throw memberError
    }

    // Extract workspace objects from memberRows
    const existingWorkspaces = (memberRows || [])
      .map(row => row.workspace)
      .filter(Boolean)

    // User's projects
    const { data: userProjects } = await supabase
      .from('projects')
      .select('id, title')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    return Response.json({
      success: true,
      existingWorkspaces,
      userProjects: userProjects || []
    })

  } catch (err) {
    console.error('[collab/context] Error:', err)
    return Response.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
