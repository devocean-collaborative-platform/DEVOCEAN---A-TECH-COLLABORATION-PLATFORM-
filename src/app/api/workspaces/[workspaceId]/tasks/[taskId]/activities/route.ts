import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextResponse, NextRequest } from 'next/server'

type Params = { params: Promise<{ workspaceId: string; taskId: string }> }

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId, taskId } = await params

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // Check membership
    const { data: member } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })

    // Fetch activities
    const { data: activities, error } = await adminClient
      .from('task_activities')
      .select(`
        *,
        user:users!user_id(id, full_name, avatar_url, email)
      `)
      .eq('workspace_id', workspaceId)
      .eq('task_id', taskId)
      .order('timestamp', { ascending: false })
      .limit(50)

    if (error) throw error

    return NextResponse.json(activities || [])
  } catch (error: any) {
    console.error('[TASK_ACTIVITIES_GET]', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
