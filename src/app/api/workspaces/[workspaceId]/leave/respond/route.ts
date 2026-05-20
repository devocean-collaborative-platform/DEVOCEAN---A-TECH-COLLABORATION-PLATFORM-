import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const LeaveResponseSchema = z.object({
  requester_id: z.string().uuid(),
  action: z.enum(['APPROVED', 'DENIED']),
})

type Params = { params: Promise<{ workspaceId: string }> }

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createClient()

    // 1. Verify user is OWNER or ADMIN
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .single()
 
    const responderRole = (membership as any)?.role
    if (responderRole !== 'owner' && responderRole !== 'admin') {
      return Response.json({ error: 'Forbidden', message: 'Only the owner or admins can respond to leave requests.' }, { status: 403 })
    }
 
    // 2. Parse body
    const body = await request.json()
    const parsed = LeaveResponseSchema.safeParse(body)
    if (!parsed.success) return Response.json({ error: 'Invalid data', issues: parsed.error.flatten() }, { status: 400 })
 
    const { requester_id, action } = parsed.data
    const adminSupabase = await createAdminClient()
 
    // 2.5 Verify requester (the one leaving) role for hierarchy
    const { data: targetMembership } = await adminSupabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', requester_id)
      .single()
 
    if (targetMembership?.role === 'admin' && action === 'APPROVED') {
      return Response.json({ 
        error: 'Bad Request', 
        message: 'Admin leave requests require a replacement admin to be assigned. Please manage this request from your Workspace Dashboard.' 
      }, { status: 400 })
    }

    if (targetMembership?.role === 'admin' && responderRole !== 'owner') {
      return Response.json({ 
        error: 'Forbidden', 
        message: 'Only the workspace owner can approve leave requests for admins.' 
      }, { status: 403 })
    }
 
    // 3. Update membership
    if (action === 'APPROVED') {
      // Set status to removed/left
      const { error: updateError } = await adminSupabase
        .from('workspace_members' as any)
        .update({
          status: 'left',
          leave_request_status: 'APPROVED',
          removal_reason: 'Voluntary Leave',
          removal_scheduled_at: new Date().toISOString()
        } as any)
        .eq('workspace_id', workspaceId)
        .eq('user_id', requester_id)
 
      if (updateError) return Response.json({ error: updateError.message }, { status: 500 })
 
      // 3.5 Clean up collaboration requests for this user/workspace to allow future re-invitation
      await adminSupabase
        .from('collaboration_requests')
        .delete()
        .eq('workspace_id', workspaceId)
        .eq('receiver_id', requester_id)
 
      // 3.6 Log activity
      const { data: requester } = await adminSupabase
        .from('users')
        .select('full_name, avatar_url')
        .eq('id', requester_id)
        .single()
 
      await adminSupabase.rpc('fn_log_workspace_activity' as any, {
        p_workspace_id: workspaceId,
        p_user_id:      requester_id,
        p_type:         'left',
        p_user_name:    requester?.full_name || 'A member',
        p_user_avatar:  requester?.avatar_url,
        p_metadata:     { responded_by: responderRole }
      })
    } else {
      // DENIED
      const { error: updateError } = await adminSupabase
        .from('workspace_members' as any)
        .update({
          leave_request_status: 'DENIED'
        } as any)
        .eq('workspace_id', workspaceId)
        .eq('user_id', requester_id)
 
      if (updateError) return Response.json({ error: updateError.message }, { status: 500 })
    }
 
    // 4. Notify requester
    const { data: workspace } = await adminSupabase
      .from('workspaces')
      .select('name')
      .eq('id', workspaceId)
      .single()
 
    const responderLabel = responderRole === 'owner' ? 'THE OWNER' : 'AN ADMIN'
    const messageText = action === 'APPROVED' 
      ? `${responderLabel} OF TEAM '${workspace?.name || 'the team'}' ACCEPT YOUR LEAVE REQUEST`
      : `YOUR LEAVE REQUEST HAS BEEN REJECTED BY ${responderLabel.toLowerCase()} AND YOU ARE STILL A MEMBER OF TEAM '${workspace?.name || 'the team'}'`
 
    await adminSupabase.from('notifications').insert({
      user_id: requester_id,
      sender_id: supabaseUserId,
      type: 'team_leave_response',
      message: messageText,
      reference_id: workspaceId,
      reference_type: 'workspace'
    })
 
    // 5. Mark responder's notification as handled
    await adminSupabase
      .from('notifications')
      .update({
        handled: true,
        status: action === 'APPROVED' ? 'accepted' : 'rejected'
      } as any)
      .eq('user_id', supabaseUserId)
      .eq('type', 'team_leave_request')
      .eq('reference_id', workspaceId)
      .eq('sender_id', requester_id)
      .eq('handled', false)
 
    return Response.json({ success: true, action }, { status: 200 })

  } catch (err) {
    console.error('[leave/respond] POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
