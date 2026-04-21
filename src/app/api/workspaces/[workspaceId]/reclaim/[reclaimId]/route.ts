import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const RespondReclaimSchema = z.object({
  action: z.enum(['accepted', 'declined'] as const, {
    error: () => ({ message: "Action must be 'accepted' or 'declined'" }),
  }),
  // Required only for 'declined'
  decline_reason: z.string().max(200).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/workspaces/[workspaceId]/reclaim/[reclaimId]
//
// Current owner accepts or declines an ownership reclaim request.
//
// If accepted:
//   1. UPDATE reclaim request → status='accepted', responded_at=NOW()
//   2. INSERT ownership_transfers (transfer_type='reclaim')
//      → DB trigger fn_execute_ownership_transfer fires atomically:
//        demotes old owner, promotes requester
//   3. System message in workspace chat
//   4. Notify requester: "Owner accepted your reclaim request"
//   5. Notify all other members: ownership changed
//
// If declined:
//   1. UPDATE reclaim request → status='declined', responded_at=NOW()
//   2. Notify requester: "Owner declined your reclaim request"
//
// Guard sequence:
//   1. Clerk auth              → 401
//   2. Zod validation          → 400
//   3. Rate limit              → 429
//   4. Resolve caller UUID     → 404
//   5. Fetch reclaim request   → 404
//   6. Owner guard             → 403
//   7. Status guard (pending)  → 409
// ─────────────────────────────────────────────────────────────────────────────

interface RouteContext {
  params: Promise<{ workspaceId: string; reclaimId: string }>
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { workspaceId, reclaimId } = await context.params

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: Auth
    // ═══════════════════════════════════════════════════════════════════════

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: Parse + validate
    // ═══════════════════════════════════════════════════════════════════════

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = RespondReclaimSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 },
      )
    }

    const { action, decline_reason } = parsed.data

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Rate limit
    // ═══════════════════════════════════════════════════════════════════════

    const rateLimitResp = await checkRateLimit(ratelimit, `reclaim-respond:${clerkId}`)
    if (rateLimitResp) return rateLimitResp

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: Resolve caller UUID + name
    // ═══════════════════════════════════════════════════════════════════════

    const supabase = await createClient()

    const { data: currentUser, error: userError } = await supabase
      .from('users')
      .select('id, full_name, avatar_url')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !currentUser) {
      return Response.json(
        { error: 'User not found', message: 'Your profile could not be resolved.' },
        { status: 404 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: Fetch reclaim request
    // ═══════════════════════════════════════════════════════════════════════

    const adminClient = await createAdminClient()

    const { data: reclaimRow, error: reclaimError } = await adminClient
      .from('ownership_reclaim_requests' as never)
      .select('id, workspace_id, requester_id, current_owner_id, status, message')
      .eq('id', reclaimId)
      .eq('workspace_id', workspaceId)
      .single()

    if (reclaimError || !reclaimRow) {
      return Response.json(
        { error: 'Not found', message: 'Reclaim request not found.' },
        { status: 404 },
      )
    }

    const reclaim = reclaimRow as {
      id: string
      workspace_id: string
      requester_id: string
      current_owner_id: string
      status: string
      message: string | null
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: Verify caller is the current owner referenced in the request
    // ═══════════════════════════════════════════════════════════════════════

    if (reclaim.current_owner_id !== currentUser.id) {
      return Response.json(
        { error: 'Forbidden', message: 'Only the current workspace owner can respond to reclaim requests.' },
        { status: 403 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: Status guard — must be pending
    // ═══════════════════════════════════════════════════════════════════════

    if (reclaim.status !== 'pending') {
      return Response.json(
        { error: 'Conflict', message: 'This reclaim request has already been responded to.' },
        { status: 409 },
      )
    }

    // Fetch workspace name + requester name for messages/notifications
    const { data: wsRow } = await adminClient
      .from('workspaces')
      .select('name')
      .eq('id', workspaceId)
      .single()

    const workspaceName = wsRow?.name ?? 'your workspace'

    const { data: requesterUser } = await adminClient
      .from('users')
      .select('full_name, avatar_url')
      .eq('id', reclaim.requester_id)
      .single()

    const requesterName = requesterUser?.full_name ?? 'a team member'

    // ═══════════════════════════════════════════════════════════════════════
    // ACCEPTED PATH
    // ═══════════════════════════════════════════════════════════════════════

    if (action === 'accepted') {
      // ─── 7a. Update reclaim status ───────────────────────────────────
      const { error: updateError } = await adminClient
        .from('ownership_reclaim_requests' as never)
        .update({
          status:       'accepted',
          responded_at: new Date().toISOString(),
        } as never)
        .eq('id', reclaimId)
        .eq('status', 'pending') // optimistic concurrency guard

      if (updateError) {
        console.error('[reclaim/respond] UPDATE reclaim error:', updateError)
        return Response.json(
          { error: updateError.message ?? 'Failed to update reclaim request' },
          { status: 500 },
        )
      }

      // ─── 7b. INSERT ownership_transfers (type='reclaim') ─────────────
      // The DB trigger fn_execute_ownership_transfer fires atomically:
      //   - Demotes current owner → role='member', status='transferred'
      //   - Promotes requester    → role='owner'
      const { error: transferError } = await adminClient
        .from('ownership_transfers' as never)
        .insert({
          workspace_id:    workspaceId,
          from_user_id:    currentUser.id,
          to_user_id:      reclaim.requester_id,
          transfer_type:   'reclaim',
          transfer_reason: reclaim.message ?? null,
        } as never)

      if (transferError) {
        console.error('[reclaim/respond] INSERT ownership_transfers error:', transferError)
        return Response.json(
          { error: transferError.message ?? 'Failed to execute ownership transfer' },
          { status: 500 },
        )
      }

      // ─── 7c. System message ──────────────────────────────────────────
      const { error: sysMsgError } = await adminClient
        .from('messages')
        .insert({
          workspace_id:      workspaceId,
          sender_id:         currentUser.id,
          content:           `${currentUser.full_name} transferred ownership to ${requesterName} (reclaim request accepted)`,
          is_encrypted:      false,
          is_system_message: true,
          message_type:      'system',
          is_deleted:        false,
          is_pinned:         false,
        } as never)

      if (sysMsgError) {
        console.warn('[reclaim/respond] system message INSERT warn:', sysMsgError)
      }

      // ─── 7d. Notify requester ────────────────────────────────────────
      const { error: requesterNotifError } = await adminClient
        .from('notifications')
        .insert({
          user_id:        reclaim.requester_id,
          type:           'ownership_transferred',
          reference_id:   workspaceId,
          reference_type: 'workspace',
          message:        `Your ownership request was accepted! You are now the Owner of ${workspaceName}`,
          action_data: {
            workspace_id:   workspaceId,
            workspace_name: workspaceName,
            from_user_id:   currentUser.id,
            from_user_name: currentUser.full_name,
            reclaim_id:     reclaimId,
            action:         'accepted',
          },
        } as never)

      if (requesterNotifError) {
        console.warn('[reclaim/respond] requester notification warn:', requesterNotifError)
      }

      // ─── 7e. Notify all other active members ────────────────────────
      const { data: allMembers } = await adminClient
        .from('workspace_members')
        .select('user_id')
        .eq('workspace_id', workspaceId)
        .in('status', ['active', 'transferred'])

      const otherNotifications = (allMembers ?? [])
        .filter(
          (m: { user_id: string }) =>
            m.user_id !== currentUser.id &&
            m.user_id !== reclaim.requester_id,
        )
        .map((m: { user_id: string }) => ({
          user_id:        m.user_id,
          type:           'ownership_transferred',
          reference_id:   workspaceId,
          reference_type: 'workspace',
          message:        `${currentUser.full_name} transferred ownership to ${requesterName} in ${workspaceName}`,
          action_data: {
            workspace_id:   workspaceId,
            workspace_name: workspaceName,
            from_user_id:   currentUser.id,
            from_user_name: currentUser.full_name,
            to_user_id:     reclaim.requester_id,
            to_user_name:   requesterName,
          },
        }))

      if (otherNotifications.length > 0) {
        const { error: otherNotifError } = await adminClient
          .from('notifications')
          .insert(otherNotifications as never)

        if (otherNotifError) {
          console.warn('[reclaim/respond] member notifications warn:', otherNotifError)
        }
      }

      return Response.json(
        {
          success: true,
          action: 'accepted',
          new_owner_id: reclaim.requester_id,
        },
        { status: 200 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DECLINED PATH
    // ═══════════════════════════════════════════════════════════════════════

    // ─── 8a. Update reclaim status ─────────────────────────────────────
    const { error: declineError } = await adminClient
      .from('ownership_reclaim_requests' as never)
      .update({
        status:       'declined',
        responded_at: new Date().toISOString(),
      } as never)
      .eq('id', reclaimId)
      .eq('status', 'pending') // optimistic concurrency guard

    if (declineError) {
      console.error('[reclaim/respond] UPDATE decline error:', declineError)
      return Response.json(
        { error: declineError.message ?? 'Failed to decline reclaim request' },
        { status: 500 },
      )
    }

    // ─── 8b. Notify requester of decline ───────────────────────────────
    const declineMessage = decline_reason
      ? `${currentUser.full_name} declined your ownership request for ${workspaceName}: "${decline_reason}"`
      : `${currentUser.full_name} declined your ownership request for ${workspaceName}`

    const { error: declineNotifError } = await adminClient
      .from('notifications')
      .insert({
        user_id:        reclaim.requester_id,
        type:           'ownership_transferred',
        reference_id:   workspaceId,
        reference_type: 'workspace',
        message:        declineMessage.length > 300
          ? declineMessage.slice(0, 297) + '...'
          : declineMessage,
        action_data: {
          workspace_id:   workspaceId,
          workspace_name: workspaceName,
          from_user_id:   currentUser.id,
          from_user_name: currentUser.full_name,
          reclaim_id:     reclaimId,
          action:         'declined',
          decline_reason: decline_reason ?? null,
        },
      } as never)

    if (declineNotifError) {
      console.warn('[reclaim/respond] decline notification warn:', declineNotifError)
    }

    return Response.json(
      {
        success: true,
        action: 'declined',
      },
      { status: 200 },
    )
  } catch (err) {
    console.error('[reclaim/respond] Unexpected error:', err)
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
