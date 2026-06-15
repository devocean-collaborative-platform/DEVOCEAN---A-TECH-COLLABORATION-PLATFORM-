import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { workspaceId } = await params
    const adminSupabase = await createAdminClient()

    // 1. Verify ownership and check status
    const { data: workspace } = await adminSupabase
      .from('workspaces')
      .select('id, name, created_by, workspace_status')
      .eq('id', workspaceId)
      .single()

    if (!workspace) return Response.json({ error: 'Workspace not found' }, { status: 404 })
    
    if (workspace.workspace_status === 'completed') {
      return Response.json({ 
        error: 'Forbidden', 
        message: "Completed projects must be reactivated with a new subscription payment. Please use the 'Reactivate Team' option in the UI." 
      }, { status: 403 })
    }

    if (workspace.created_by !== supabaseUserId) {
      return Response.json({ error: 'Forbidden', message: 'Only the owner can restore the team.' }, { status: 403 })
    }

    // 2. Perform restore
    const { error: updateError } = await adminSupabase
      .from('workspaces')
      .update({ workspace_status: 'active' })
      .eq('id', workspaceId)

    if (updateError) throw updateError

    // 3. Log activity
    const { data: user } = await adminSupabase
      .from('users')
      .select('full_name, avatar_url')
      .eq('id', supabaseUserId)
      .single()

    await adminSupabase.rpc('fn_log_workspace_activity' as any, {
      p_workspace_id: workspaceId,
      p_user_id:      supabaseUserId,
      p_type:         'restored',
      p_user_name:    user?.full_name || 'Owner',
      p_user_avatar:  user?.avatar_url,
      p_metadata:     {}
    })

    // 4. System message
    await adminSupabase.from('messages').insert({
      workspace_id: workspaceId,
      sender_id: supabaseUserId,
      content: 'Owner has restored this team workspace to active.',
      is_encrypted: false,
      is_system_message: true,
      message_type: 'system'
    })

    return Response.json({ success: true })
  } catch (err: any) {
    console.error('[restore] error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
