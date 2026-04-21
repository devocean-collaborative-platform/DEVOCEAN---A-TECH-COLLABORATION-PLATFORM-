import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { TransferOwnershipSchema } from '@/lib/validations/workspace.schema'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/workspaces/[workspaceId]/transfer
//
// Voluntary ownership transfer.  Only the current owner can invoke this.
//
// The DB trigger  fn_execute_ownership_transfer  (SECURITY DEFINER) fires
// on INSERT to ownership_transfers and atomically:
//   1. Demotes old owner → role='member', status='transferred'
//   2. Promotes new owner → role='owner'
//
// This means the API route only needs to:
//   a. INSERT into ownership_transfers
//   b. Insert system message
//   c. Fan-out notifications
//
// Guard sequence:
//   1. Clerk auth                        → 401
//   2. Zod validation (TransferOwnership) → 400
//   3. Rate limit                        → 429
//   4. Resolve caller UUID               → 404
//   5. Owner guard                       → 403
//   6. Target exists + is active member  → 404 / 400
//   7. INSERT ownership_transfers        → 500  (trigger fires atomically)
//   8. System message                    → non-fatal
//   9. Notifications to all members      → non-fatal
// ─────────────────────────────────────────────────────────────────────────────

interface RouteContext {
  params: Promise<{ workspaceId: string }>
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { workspaceId } = await context.params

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

    const parsed = TransferOwnershipSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 },
      )
    }

    const { new_owner_id, confirmation } = parsed.data

    // Redundant check — Zod literal guarantees this, but defense-in-depth
    if (confirmation !== 'TRANSFER') {
      return Response.json(
        { error: 'Bad request', message: 'Type TRANSFER exactly to confirm.' },
        { status: 400 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Rate limit
    // ═══════════════════════════════════════════════════════════════════════

    const rateLimitResp = await checkRateLimit(ratelimit, `transfer:${clerkId}`)
    if (rateLimitResp) return rateLimitResp

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: Resolve caller's Supabase UUID + name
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
    // STEP 5: Verify requester is CURRENT OWNER
    // ═══════════════════════════════════════════════════════════════════════

    const { data: ownerMember, error: ownerError } = await supabase
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', currentUser.id)
      .eq('status', 'active')
      .maybeSingle()

    if (ownerError) {
      console.error('[transfer] owner check error:', ownerError)
      return Response.json(
        { error: 'Failed to verify workspace membership' },
        { status: 500 },
      )
    }

    if (!ownerMember || ownerMember.role !== 'owner') {
      return Response.json(
        { error: 'Forbidden', message: 'Only the workspace owner can transfer ownership.' },
        { status: 403 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: Self-transfer guard + verify target is active member
    // ═══════════════════════════════════════════════════════════════════════

    if (new_owner_id === currentUser.id) {
      return Response.json(
        { error: 'Bad request', message: 'Cannot transfer ownership to yourself.' },
        { status: 400 },
      )
    }

    const { data: targetMember, error: targetError } = await supabase
      .from('workspace_members')
      .select('id, user_id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', new_owner_id)
      .eq('status', 'active')
      .maybeSingle()

    if (targetError) {
      console.error('[transfer] target member check error:', targetError)
      return Response.json(
        { error: 'Failed to verify target membership' },
        { status: 500 },
      )
    }

    if (!targetMember) {
      return Response.json(
        { error: 'Not found', message: 'The specified user is not an active member of this workspace.' },
        { status: 404 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: Execute transfer (SERVICE ROLE)
    //
    // INSERT into ownership_transfers fires trigger fn_execute_ownership_transfer
    // which atomically demotes old owner → member and promotes new owner.
    // The trigger runs as SECURITY DEFINER so it bypasses RLS.
    //
    // We still need the admin client for the INSERT itself because the
    // authenticated user may not have INSERT permission on ownership_transfers.
    // ═══════════════════════════════════════════════════════════════════════

    const adminClient = await createAdminClient()

    const { error: transferError } = await adminClient
      .from('ownership_transfers' as never)
      .insert({
        workspace_id:    workspaceId,
        from_user_id:    currentUser.id,
        to_user_id:      new_owner_id,
        transfer_type:   'voluntary',
        transfer_reason: null,
      } as never)

    if (transferError) {
      console.error('[transfer] INSERT ownership_transfers error:', transferError)
      return Response.json(
        { error: transferError.message ?? 'Failed to execute ownership transfer' },
        { status: 500 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: System message in workspace chat
    // Non-fatal — transfer already completed at this point.
    // ═══════════════════════════════════════════════════════════════════════

    // Fetch new owner name for the system message
    const { data: newOwnerUser } = await adminClient
      .from('users')
      .select('full_name')
      .eq('id', new_owner_id)
      .single()

    const newOwnerName = newOwnerUser?.full_name ?? 'a team member'

    const { error: sysMsgError } = await adminClient
      .from('messages')
      .insert({
        workspace_id:     workspaceId,
        sender_id:        currentUser.id,
        content:          `${currentUser.full_name} transferred ownership to ${newOwnerName}`,
        is_encrypted:     false,
        is_system_message: true,
        message_type:     'system',
        is_deleted:       false,
        is_pinned:        false,
      } as never)

    if (sysMsgError) {
      console.warn('[transfer] system message INSERT warn:', sysMsgError)
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 9: Notifications to ALL active members
    //
    // New owner gets: "You are now the Owner of [workspace]"
    // Everyone else:  "[OldOwner] transferred ownership to [NewOwner] in [workspace]"
    // ═══════════════════════════════════════════════════════════════════════

    const { data: wsRow } = await adminClient
      .from('workspaces')
      .select('name')
      .eq('id', workspaceId)
      .single()

    const workspaceName = wsRow?.name ?? 'your workspace'

    // Get ALL active members (including old owner, new owner)
    const { data: allMembers, error: membersError } = await adminClient
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', workspaceId)
      // After the trigger, old owner has status='transferred', so we query
      // active + transferred to include everyone who should be notified
      .in('status', ['active', 'transferred'])

    if (membersError) {
      console.warn('[transfer] members lookup warn:', membersError)
    }

    const notificationPayloads = (allMembers ?? [])
      .filter((m: { user_id: string }) => m.user_id !== currentUser.id) // don't notify old owner (they initiated it)
      .map((m: { user_id: string }) => {
        const isNewOwner = m.user_id === new_owner_id

        return {
          user_id:        m.user_id,
          type:           'ownership_transferred',
          reference_id:   workspaceId,
          reference_type: 'workspace',
          message: isNewOwner
            ? `You are now the Owner of ${workspaceName}`
            : `${currentUser.full_name} transferred ownership to ${newOwnerName} in ${workspaceName}`,
          action_data: {
            workspace_id:   workspaceId,
            workspace_name: workspaceName,
            from_user_id:   currentUser.id,
            from_user_name: currentUser.full_name,
            to_user_id:     new_owner_id,
            to_user_name:   newOwnerName,
          },
        }
      })

    if (notificationPayloads.length > 0) {
      const { error: notifError } = await adminClient
        .from('notifications')
        .insert(notificationPayloads as never)

      if (notifError) {
        console.warn('[transfer] notifications INSERT warn:', notifError)
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 10: Return success
    // ═══════════════════════════════════════════════════════════════════════

    return Response.json(
      { success: true, new_owner_id },
      { status: 200 },
    )
  } catch (err) {
    console.error('[transfer] Unexpected error:', err)
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
