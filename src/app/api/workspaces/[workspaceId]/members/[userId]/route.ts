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
 
    // 1. Resolve requester membership
    const { data: requesterMembership } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .single()
 
    const requesterRole = requesterMembership?.role
    if (requesterRole !== 'owner' && requesterRole !== 'admin') {
      return new Response(JSON.stringify({ 
        error: 'Forbidden', 
        message: 'Only the workspace owner or admins have authority to remove members.' 
      }), { status: 403 })
    }
 
    // 2. Fetch target membership and role
    const { data: targetMembership } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', targetUserId)
      .maybeSingle()
 
    if (!targetMembership) {
      return new Response(JSON.stringify({ error: 'Not Found', message: 'Target user is not a member of this workspace.' }), { status: 404 })
    }
 
    // Hierarchy guard: No one can remove the owner. 
    if (targetMembership.role === 'owner') {
      return new Response(JSON.stringify({ 
        error: 'Forbidden', 
        message: 'The workspace owner cannot be removed. Transfer ownership first if you wish to leave.' 
      }), { status: 403 })
    }
 
    // 3. Prevent self-removal via this endpoint (admins/members should use /leave)
    if (targetUserId === supabaseUserId) {
      return new Response(JSON.stringify({ 
        error: 'Bad Request', 
        message: 'You cannot remove yourself via this endpoint. Please use the Leave Workspace option.' 
      }), { status: 400 })
    }
 
    // 4. Fetch user details for system messages/notifications
    const { data: targetUser } = await adminClient
      .from('users')
      .select('full_name, avatar_url')
      .eq('id', targetUserId)
      .single()
 
    const { data: currentUser } = await adminClient
      .from('users')
      .select('full_name')
      .eq('id', supabaseUserId)
      .single()
 
    // 5. Perform the removal (Soft delete by status update)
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
 
    // 6. Clean up collaboration requests
    await adminClient
      .from('collaboration_requests')
      .delete()
      .eq('workspace_id', workspaceId)
      .or(`receiver_id.eq.${targetUserId},sender_id.eq.${targetUserId}`)
 
    // 7. Inject System Message to the chat
    const roleLabel = requesterRole === 'owner' ? 'Owner' : 'Admin'
    await adminClient
      .from('messages')
      .insert({
        workspace_id: workspaceId,
        sender_id: supabaseUserId,
        content: `${roleLabel} (${currentUser?.full_name || 'Staff'}) has removed ${targetUser?.full_name || 'a member'} from the team. Reason: ${reason}`,
        is_encrypted: false,
        is_system_message: true,
        message_type: 'system'
      })
 
    // 8. Log activity
    await adminClient.rpc('fn_log_workspace_activity' as any, {
      p_workspace_id: workspaceId,
      p_user_id:      targetUserId,
      p_type:         'removed',
      p_user_name:    targetUser?.full_name || 'A member',
      p_user_avatar:  targetUser?.avatar_url,
      p_metadata:     { 
        by_name: currentUser?.full_name || roleLabel,
        by_role: requesterRole,
        reason: reason
      }
    })
 
    // 9. Notify the removed member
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
        message: `You were removed from the team "${workspace?.name || 'Unknown Workspace'}" by an ${roleLabel.toLowerCase()}. Reason: ${reason}`,
        action_data: { 
          workspace_id: workspaceId, 
          workspace_name: workspace?.name,
          removed_by_role: requesterRole,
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
