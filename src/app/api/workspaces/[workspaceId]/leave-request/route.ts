/**
 * ═══════════════════════════════════════════════════════════════
 * DEVOCEAN — Workspace Leave Request System
 * /api/workspaces/[workspaceId]/leave-request
 * ═══════════════════════════════════════════════════════════════
 *
 * POST   → Member/Admin submits a leave request
 * GET    → Owner/Admin views pending leave requests
 * PATCH  → Owner/Admin responds (approve / deny)
 *
 * GOVERNANCE RULES (enforced at every step):
 *   • Client (owner) can NEVER leave their workspace
 *   • Admin leave → ONLY owner can approve; replacement admin REQUIRED
 *   • Member leave → owner OR team_admin can approve
 *   • One pending leave request per member at a time
 *   • Forcible removal (DELETE /members) is separate
 * ═══════════════════════════════════════════════════════════════
 */

import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'

// ── Param Types ─────────────────────────────────────────────────

type Params = { params: Promise<{ workspaceId: string }> }

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isUUID = (v: string) => UUID_REGEX.test(v)

// ── Validation Schemas ──────────────────────────────────────────

const SubmitLeaveSchema = z.object({
  message: z.string().max(300).optional(),
})

const RespondLeaveSchema = z.object({
  request_id:           z.string().uuid('request_id must be a valid UUID'),
  action:               z.enum(['approve', 'deny']),
  response_note:        z.string().max(300).optional(),
  replacement_admin_id: z.string().uuid().optional(),
})

// ── Authority Roles ─────────────────────────────────────────────

const ELEVATED_ROLES = ['owner', 'admin'] as const

// ══════════════════════════════════════════════════════════════════
// POST /api/workspaces/[workspaceId]/leave-request
//
// Submit a leave request. Validates all governance rules.
// ══════════════════════════════════════════════════════════════════

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params

    if (!workspaceId || !isUUID(workspaceId)) {
      return NextResponse.json({ error: 'Invalid workspaceId' }, { status: 400 })
    }

    // ── STEP 1: Auth ────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const supabase: any = await createAdminClient()

    // ── STEP 2: Parse body ──────────────────────────────────────
    let body: unknown
    try { body = await request.json() } catch { body = {} }

    const parsed = SubmitLeaveSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    // ── STEP 3: Get current user's DB role + platform role ──────
    const { data: rawUserRow } = await supabase
      .from('users')
      .select('user_role, full_name, avatar_url')
      .eq('id', supabaseUserId)
      .single()

    const userRow: any = rawUserRow

    // ── STEP 4: Block clients from ever leaving ─────────────────
    if (userRow?.user_role === 'client') {
      return NextResponse.json(
        {
          error: 'CLIENT_CANNOT_LEAVE',
          message: 'Client owners cannot leave their own workspace. You may archive it instead.',
        },
        { status: 403 }
      )
    }

    // ── STEP 5: Get membership row ──────────────────────────────
    const { data: membership, error: memberError } = await supabase
      .from('workspace_members')
      .select('id, role, status')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .in('status', ['active', 'joined'])
      .order('joined_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (memberError || !membership) {
      return NextResponse.json(
        { error: 'NOT_A_MEMBER', message: 'You are not an active member of this workspace.' },
        { status: 403 }
      )
    }

    // ── STEP 6: Block workspace owner (role = 'owner') ──────────
    if (membership.role === 'owner') {
      return NextResponse.json(
        {
          error: 'CLIENT_CANNOT_LEAVE',
          message: 'The workspace owner cannot leave. Transfer ownership first.',
        },
        { status: 403 }
      )
    }

    // ── STEP 7: Determine request_type ─────────────────────────
    const requestType = membership.role === 'admin' ? 'admin_leave' : 'member_leave'
    const memberRole  = membership.role === 'admin' ? 'team_admin' : 'member'

    // ── STEP 8: No duplicate pending requests ───────────────────
    const { data: existing } = await supabase
      .from('leave_requests')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('requester_id', clerkId)
      .eq('status', 'pending')
      .maybeSingle()

    if (existing) {
      return NextResponse.json(
        { error: 'DUPLICATE_REQUEST', message: 'You already have a pending leave request for this workspace.' },
        { status: 409 }
      )
    }

    // ── STEP 9: Fetch workspace name ────────────────────────────
    const { data: workspace } = await supabase
      .from('workspaces')
      .select('id, name, created_by')
      .eq('id', workspaceId)
      .single()

    if (!workspace) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 })
    }

    // ── STEP 10: Insert leave request ───────────────────────────
    const { data: leaveReq, error: insertError } = await supabase
      .from('leave_requests')
      .insert({
        workspace_id:  workspaceId,
        requester_id:  clerkId,
        request_type:  requestType,
        member_role:   memberRole,
        message:       parsed.data.message ?? null,
        status:        'pending',
      })
      .select('id')
      .single()

    if (insertError || !leaveReq) {
      console.error('[leave-request] INSERT error:', insertError)
      return NextResponse.json({ error: 'Failed to submit leave request.' }, { status: 500 })
    }

    // ── STEP 11: Send notifications ─────────────────────────────
    const notifBase = {
      reference_id:   leaveReq.id,
      reference_type: 'workspaces' as const,
      action_data: {
        workspace_id:   workspaceId,
        workspace_name: workspace.name,
        requester_id:   supabaseUserId,
        requester_name: userRow?.full_name ?? 'A member',
        request_type:   requestType,
        request_id:     leaveReq.id,
      },
    }

    if (requestType === 'admin_leave') {
      // Admin leave → notify ONLY the owner
      await supabase.from('notifications').insert({
        ...notifBase,
        user_id:   workspace.created_by,
        sender_id: supabaseUserId,
        type:      'team_member_removed',
        message:   `${userRow?.full_name ?? 'Your team admin'} has requested to leave the workspace "${workspace.name}". Approval requires assigning a replacement admin.`,
      })
    } else {
      // Member leave → notify owner + all admins
      const { data: admins } = await supabase
        .from('workspace_members')
        .select('user_id')
        .eq('workspace_id', workspaceId)
        .in('role', ['owner', 'admin'])
        .eq('status', 'active')
        .neq('user_id', supabaseUserId)

      if (admins && admins.length > 0) {
        const notifs = admins.map((a: any) => ({
          ...notifBase,
          user_id:   a.user_id,
          sender_id: supabaseUserId,
          type:      'team_member_removed' as const,
          message:   `${userRow?.full_name ?? 'A member'} has requested to leave the workspace "${workspace.name}".`,
        }))
        await supabase.from('notifications').insert(notifs)
      }
    }

    return NextResponse.json({ request_id: leaveReq.id }, { status: 200 })
  } catch (err) {
    console.error('[leave-request] POST error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ══════════════════════════════════════════════════════════════════
// GET /api/workspaces/[workspaceId]/leave-request
//
// Returns all pending leave requests for this workspace.
// Accessible by owner and team_admins only.
// ══════════════════════════════════════════════════════════════════

export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params

    if (!workspaceId || !isUUID(workspaceId)) {
      return NextResponse.json({ error: 'Invalid workspaceId' }, { status: 400 })
    }

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    const supabase: any = await createAdminClient()

    // Verify requester is owner or admin
    const { data: myMembership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (!myMembership || !ELEVATED_ROLES.includes(myMembership.role as typeof ELEVATED_ROLES[number])) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only the owner or team admin can view leave requests.' },
        { status: 403 }
      )
    }

    // Fetch pending leave requests with requester details
    const { data: requests, error } = await supabase
      .from('leave_requests')
      .select(`
        id,
        request_type,
        member_role,
        message,
        status,
        created_at,
        expires_at,
        requester:requester_id (
          id,
          full_name,
          username,
          avatar_url,
          primary_domain
        )
      `)
      .eq('workspace_id', workspaceId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true })

    if (error) {
      console.error('[leave-request] GET error:', error)
      return NextResponse.json({ error: 'Failed to fetch leave requests.' }, { status: 500 })
    }

    return NextResponse.json({ requests: requests ?? [] }, { status: 200 })
  } catch (err) {
    console.error('[leave-request] GET error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ══════════════════════════════════════════════════════════════════
// PATCH /api/workspaces/[workspaceId]/leave-request
//
// Respond to a leave request: approve or deny.
// ══════════════════════════════════════════════════════════════════

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params

    if (!workspaceId || !isUUID(workspaceId)) {
      return NextResponse.json({ error: 'Invalid workspaceId' }, { status: 400 })
    }

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // ── Parse body ──────────────────────────────────────────────
    let body: unknown
    try { body = await request.json() } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = RespondLeaveSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { request_id, action, response_note, replacement_admin_id } = parsed.data
    const supabase: any = await createAdminClient()

    // ── Fetch the leave request ─────────────────────────────────
    const { data: leaveReq, error: leaveError } = await supabase
      .from('leave_requests')
      .select('id, requester_id, request_type, member_role, status, workspace_id')
      .eq('id', request_id)
      .eq('workspace_id', workspaceId)
      .single()

    if (leaveError || !leaveReq) {
      return NextResponse.json({ error: 'Leave request not found.' }, { status: 404 })
    }

    if (leaveReq.status !== 'pending') {
      return NextResponse.json(
        { error: 'This leave request has already been resolved.' },
        { status: 409 }
      )
    }

    // ── Verify responder authority ──────────────────────────────
    const { data: myMembership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (!myMembership) {
      return NextResponse.json({ error: 'Forbidden', message: 'You are not a member of this workspace.' }, { status: 403 })
    }

    const responderRole = myMembership.role

    // admin_leave → ONLY owner can approve/deny
    if (leaveReq.request_type === 'admin_leave' && responderRole !== 'owner') {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only the workspace owner can respond to admin leave requests.' },
        { status: 403 }
      )
    }

    // member_leave → owner or admin can approve/deny
    if (
      leaveReq.request_type === 'member_leave' &&
      !ELEVATED_ROLES.includes(responderRole as typeof ELEVATED_ROLES[number])
    ) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only the owner or team admin can respond to member leave requests.' },
        { status: 403 }
      )
    }

    // ── Fetch workspace name for notifications ──────────────────
    const { data: workspace } = await supabase
      .from('workspaces')
      .select('name')
      .eq('id', workspaceId)
      .single()

    const workspaceName = workspace?.name ?? 'your workspace'

    // ── Fetch requester info for notifications ──────────────────
    const { data: requester } = await supabase
      .from('users')
      .select('id, full_name, avatar_url')
      .eq('clerk_id', leaveReq.requester_id)
      .maybeSingle()

    if (!requester) {
      return NextResponse.json({ error: 'Requester user not found' }, { status: 404 })
    }

    const requesterName = requester?.full_name ?? 'The member'

    // ── DENY ────────────────────────────────────────────────────
    if (action === 'deny') {
      await supabase
        .from('leave_requests')
        .update({
          status:       'denied',
          responded_by: supabaseUserId,
          response_note: response_note ?? null,
          responded_at: new Date().toISOString(),
        })
        .eq('id', request_id)

      // Notify requester
      await supabase.from('notifications').insert({
        user_id:        requester.id,
        sender_id:      supabaseUserId,
        type:           'team_member_removed',
        message:        `Your leave request for workspace "${workspaceName}" was denied.${response_note ? ` Reason: ${response_note}` : ''}`,
        reference_id:   request_id,
        reference_type: 'workspaces',
        action_data: {
          workspace_id: workspaceId,
          request_id,
          action:       'denied',
          response_note,
        },
      })

      return NextResponse.json({ message: 'Leave request denied.' }, { status: 200 })
    }

    // ── APPROVE — admin_leave ───────────────────────────────────
    if (action === 'approve' && leaveReq.request_type === 'admin_leave') {
      // Replacement admin is required
      if (!replacement_admin_id) {
        return NextResponse.json(
          {
            error: 'REPLACEMENT_REQUIRED',
            message: 'You must assign a replacement team admin before approving an admin leave request.',
          },
          { status: 400 }
        )
      }

      // Verify replacement is an active workspace member
      const { data: replacementMember } = await supabase
        .from('workspace_members')
        .select('id, role, user_id')
        .eq('workspace_id', workspaceId)
        .eq('user_id', replacement_admin_id)
        .eq('status', 'active')
        .maybeSingle()

      if (!replacementMember) {
        return NextResponse.json(
          { error: 'INVALID_REPLACEMENT', message: 'The designated replacement admin is not an active member of this workspace.' },
          { status: 400 }
        )
      }

      // Cannot designate the leaving admin as their own replacement
      if (replacement_admin_id === requester.id) {
        return NextResponse.json(
          { error: 'INVALID_REPLACEMENT', message: 'The replacement admin cannot be the same person who is leaving.' },
          { status: 400 }
        )
      }

      // 1. Promote replacement to admin
      await supabase
        .from('workspace_members')
        .update({ role: 'admin' })
        .eq('workspace_id', workspaceId)
        .eq('user_id', replacement_admin_id)

      // 2. Demote leaving admin back to member (before removal)
      await supabase
        .from('workspace_members')
        .update({ role: 'member' })
        .eq('workspace_id', workspaceId)
        .eq('user_id', requester.id)

      // 3. Mark leaving admin as 'left'
      await supabase
        .from('workspace_members')
        .update({ status: 'left' })
        .eq('workspace_id', workspaceId)
        .eq('user_id', requester.id)

      // 4. Update leave request row
      await supabase
        .from('leave_requests')
        .update({
          status:               'approved',
          responded_by:         supabaseUserId,
          replacement_admin_id: replacement_admin_id,
          response_note:        response_note ?? null,
          responded_at:         new Date().toISOString(),
        })
        .eq('id', request_id)

      // 5. Fetch replacement user's name for system message
      const { data: replacementUser } = await supabase
        .from('users')
        .select('full_name')
        .eq('id', replacement_admin_id)
        .single()

      // 6. System message in workspace chat
      await supabase.from('messages').insert({
        workspace_id:      workspaceId,
        sender_id:         supabaseUserId,
        content:           `${requesterName} has left the workspace. ${replacementUser?.full_name ?? 'A member'} has been appointed as the new Team Admin.`,
        is_encrypted:      false,
        is_system_message: true,
        message_type:      'system',
      })

      // 7. Notify all active members
      const { data: allMembers } = await supabase
        .from('workspace_members')
        .select('user_id')
        .eq('workspace_id', workspaceId)
        .eq('status', 'active')

      if (allMembers && allMembers.length > 0) {
        const memberNotifs = allMembers.map((m: any) => ({
          user_id:        m.user_id,
          sender_id:      supabaseUserId,
          type:           'team_member_removed' as const,
          message:        `${requesterName} has left the workspace "${workspaceName}". ${replacementUser?.full_name ?? 'A member'} is the new Team Admin.`,
          reference_id:   workspaceId,
          reference_type: 'workspaces' as const,
          action_data: {
            workspace_id:      workspaceId,
            workspace_name:    workspaceName,
            left_member_id:    requester.id,
            left_member_name:  requesterName,
            new_admin_id:      replacement_admin_id,
            new_admin_name:    replacementUser?.full_name,
          },
        }))
        await supabase.from('notifications').insert(memberNotifs)
      }

      // Also notify the member who left
      await supabase.from('notifications').insert({
        user_id:        requester.id,
        sender_id:      supabaseUserId,
        type:           'team_member_removed',
        message:        `Your leave request for "${workspaceName}" has been approved. ${replacementUser?.full_name ?? 'A member'} is the new Team Admin.`,
        reference_id:   request_id,
        reference_type: 'workspaces',
        action_data:    { workspace_id: workspaceId, action: 'approved' },
      })

      return NextResponse.json({ message: 'Admin leave approved. Workspace admin role transferred.' }, { status: 200 })
    }

    // ── APPROVE — member_leave ──────────────────────────────────
    if (action === 'approve' && leaveReq.request_type === 'member_leave') {
      // Mark member as left
      await supabase
        .from('workspace_members')
        .update({ status: 'left' })
        .eq('workspace_id', workspaceId)
        .eq('user_id', requester.id)

      // Update leave request
      await supabase
        .from('leave_requests')
        .update({
          status:       'approved',
          responded_by: supabaseUserId,
          response_note: response_note ?? null,
          responded_at: new Date().toISOString(),
        })
        .eq('id', request_id)

      // System message
      await supabase.from('messages').insert({
        workspace_id:      workspaceId,
        sender_id:         supabaseUserId,
        content:           `${requesterName} has left the workspace.`,
        is_encrypted:      false,
        is_system_message: true,
        message_type:      'system',
      })

      // Notify the requester
      await supabase.from('notifications').insert({
        user_id:        requester.id,
        sender_id:      supabaseUserId,
        type:           'team_member_removed',
        message:        `Your leave request for workspace "${workspaceName}" has been approved. You have been removed from the team.`,
        reference_id:   request_id,
        reference_type: 'workspaces',
        action_data:    { workspace_id: workspaceId, action: 'approved' },
      })

      return NextResponse.json({ message: 'Leave request approved. Member has left the workspace.' }, { status: 200 })
    }

    return NextResponse.json({ error: 'Unhandled action.' }, { status: 400 })
  } catch (err) {
    console.error('[leave-request] PATCH error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
