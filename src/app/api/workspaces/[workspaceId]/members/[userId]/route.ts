import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

type Params = { params: Promise<{ workspaceId: string; userId: string }> }

/**
 * DELETE /api/workspaces/[workspaceId]/members/[userId]
 * 
 * Removes a member from the workspace. 
 * ONLY AUTHORITY: Workspace Owner.
 * REQUIRES: A compulsory reason in the request body.
 */
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { workspaceId, userId: targetUserId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const body = await req.json()
    const { reason } = body

    if (!reason || typeof reason !== 'string' || reason.trim().length < 5) {
      return new Response(JSON.stringify({ 
        error: 'Bad Request', 
        message: 'A compulsory removal reason (minimum 5 characters) is required.' 
      }), { status: 400 })
    }

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // 1. Verify requester is the workspace owner
    const { data: requesterMembership } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .single()

    if (requesterMembership?.role !== 'owner') {
      return new Response(JSON.stringify({ 
        error: 'Forbidden', 
        message: 'Only the workspace owner has authority to remove members.' 
      }), { status: 403 })
    }

    // 2. Prevent owner from removing themselves
    if (targetUserId === supabaseUserId) {
      return new Response(JSON.stringify({ 
        error: 'Bad Request', 
        message: 'You cannot remove yourself. Transfer ownership first if you wish to leave.' 
      }), { status: 400 })
    }

    // 3. Fetch target user's name for the system message
    const { data: targetUser } = await adminClient
      .from('users')
      .select('full_name, avatar_url')
      .eq('id', targetUserId)
      .single()

    // 3.1 Fetch current user (owner) info for metadata
    const { data: currentUser } = await adminClient
      .from('users')
      .select('full_name')
      .eq('id', supabaseUserId)
      .single()

    // 4. Perform the removal (Soft delete by status update)
    const { error: removeError } = await adminClient
      .from('workspace_members')
      .update({ 
        status: 'removed',
        removed_by: supabaseUserId,
        removal_reason: reason
      })
      .eq('workspace_id', workspaceId)
      .eq('user_id', targetUserId)

    if (removeError) {
      console.error('[members/remove] Error:', removeError)
      return new Response(JSON.stringify({ error: 'Failed to remove member' }), { status: 500 })
    }

    // 4.5 Clean up collaboration requests for this user/workspace to allow future re-invitation
    await adminClient
      .from('collaboration_requests')
      .delete()
      .eq('workspace_id', workspaceId)
      .or(`receiver_id.eq.${targetUserId},sender_id.eq.${targetUserId}`)

    // 5. Inject System Message to the chat
    await adminClient
      .from('messages')
      .insert({
        workspace_id: workspaceId,
        sender_id: supabaseUserId,
        content: `Owner has removed ${targetUser?.full_name || 'a member'} from the team. Reason: ${reason}`,
        is_encrypted: false,
        is_system_message: true,
        message_type: 'system'
      })

    // 6. Log activity
    await adminClient.rpc('fn_log_workspace_activity' as any, {
      p_workspace_id: workspaceId,
      p_user_id:      targetUserId,
      p_type:         'removed',
      p_user_name:    targetUser?.full_name || 'A member',
      p_user_avatar:  targetUser?.avatar_url,
      p_metadata:     { by_name: (currentUser as any)?.full_name || 'Owner' }
    })

    // 6. Fetch workspace detail and Notify the removed member
    const { data: workspace } = await adminClient
      .from('workspaces')
      .select('name')
      .eq('id', workspaceId)
      .single()

    await adminClient
      .from('notifications')
      .insert({
        user_id: targetUserId,
        type: 'team_member_removed',
        reference_id: workspaceId,
        reference_type: 'workspace',
        message: `You were removed from the team "${workspace?.name || 'Unknown Workspace'}" by the owner. Reason: ${reason}`,
        action_data: { 
          workspace_id: workspaceId, 
          workspace_name: workspace?.name,
          reason: reason 
        },
        is_read: false,
        created_at: new Date().toISOString()
      })

    return new Response(JSON.stringify({ success: true }), { status: 200 })
  } catch (error: any) {
    console.error('[members/remove] Unhandled error:', error)
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), { status: 500 })
  }
}
