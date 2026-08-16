import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const AdminAssignmentSchema = z.object({
  target_user_id: z.string().uuid(),
  action: z.enum(['PROMOTE', 'DEMOTE']),
})

type Params = { params: Promise<{ workspaceId: string }> }

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found', message: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()
    
    // 1. Verify requester is the ACTIVE OWNER.
    //    SECURITY: We MUST filter by status='active' here.
    //    A removed or transferred user can still have role='owner' in a stale
    //    DB row. Without this filter, they would pass the isOwner check below.
    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')          // ← SECURITY FIX: only active members qualify
      .maybeSingle()

    const { data: workspaceInfo } = await adminClient
      .from('workspaces')
      .select('created_by')
      .eq('id', workspaceId)
      .single()

    const currentRole = ((membership as any)?.role || '').toLowerCase()
    const isOwner = currentRole === 'owner' || workspaceInfo?.created_by === supabaseUserId

    if (!isOwner) {
      return Response.json({ 
        error: 'Forbidden', 
        message: 'Only the workspace owner can assign or revoke admin roles.' 
      }, { status: 403 })
    }

    // 2. Parse body
    const body = await request.json()
    const parsed = AdminAssignmentSchema.safeParse(body)
    if (!parsed.success) return Response.json({ error: 'Invalid data', message: 'The provided data is invalid', issues: parsed.error.flatten() }, { status: 400 })

    const { target_user_id, action } = parsed.data
    const adminSupabase = await createAdminClient()

    // 3. Verify target is a member
    const { data: targetMembership } = await adminSupabase
      .from('workspace_members')
      .select('role, status')
      .eq('workspace_id', workspaceId)
      .eq('user_id', target_user_id)
      .maybeSingle()

    if (!targetMembership) {
      return Response.json({ error: 'Not Found', message: 'Target user is not a member of this workspace.' }, { status: 404 })
    }

    if (target_user_id === supabaseUserId) {
        return Response.json({ error: 'Bad Request', message: 'You cannot change your own role.' }, { status: 400 })
    }

    if (action === 'PROMOTE') {
      const { data: existingAdmins } = await adminSupabase
        .from('workspace_members')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('role', 'admin')

      if (existingAdmins && existingAdmins.length > 0) {
        return Response.json({ error: 'Conflict', message: 'This workspace already has an Admin. You can only have one Admin per team.' }, { status: 409 })
      }
    }

    const newRole = action === 'PROMOTE' ? 'admin' : 'member'
    
    // 4. Update role
    const { error: updateError } = await adminSupabase
      .from('workspace_members')
      .update({ role: newRole } as any)
      .eq('workspace_id', workspaceId)
      .eq('user_id', target_user_id)

    if (updateError) return Response.json({ error: 'Database error', message: `Database error: ${updateError.message}` }, { status: 500 })

    // 5. System message & Notification
    const { data: targetUser } = await adminSupabase
      .from('users')
      .select('full_name')
      .eq('id', target_user_id)
      .single()

    const { data: workspace } = await adminSupabase
      .from('workspaces')
      .select('name')
      .eq('id', workspaceId)
      .single()

    const message = action === 'PROMOTE' 
      ? `has promoted ${targetUser?.full_name || 'a member'} to Admin.` 
      : `has revoked Admin privileges from ${targetUser?.full_name || 'a member'}.`

    await adminSupabase.from('messages').insert({
      workspace_id: workspaceId,
      sender_id: supabaseUserId,
      content: `Owner ${message}`,
      is_encrypted: false,
      is_system_message: true,
      message_type: 'system'
    })

    // Notify the target member (wrapped in try/catch so notification failure doesn't block role update)
    try {
      await adminSupabase.from('notifications').insert({
        user_id: target_user_id,
        sender_id: supabaseUserId,
        type: 'team_member_joined', // using an allowed constraint-safe type
        message: `You have been ${action === 'PROMOTE' ? 'promoted to Admin' : 'demoted to Member'} in "${workspace?.name}".`,
        reference_id: workspaceId,
        reference_type: 'workspace'
      })
    } catch (notifErr) {
      console.warn('[admin/assign] Notification insert failed (non-blocking):', notifErr)
    }

    return Response.json({ success: true, role: newRole }, { status: 200 })

  } catch (err) {
    console.error('[admin/assign] POST error:', err)
    return Response.json({ 
      error: 'Internal server error', 
      message: err instanceof Error ? err.message : 'An unexpected server error occurred' 
    }, { status: 500 })
  }
}
