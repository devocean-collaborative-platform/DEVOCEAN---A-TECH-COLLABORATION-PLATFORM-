import { auth, currentUser } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { RespondSchema } from '@/lib/validations/collaboration.schema'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/collaboration/respond
//
// Receiver accepts or rejects a pending collaboration request.
// Uses SERVICE ROLE for all mutations (notifications INSERT is blocked
// for `authenticated` by RLS, workspace_members INSERT needs to bypass
// RLS anti-enumeration policies, and system messages bypass encryption
// constraint).
//
// Guard sequence:
//   1. Clerk auth                  → 401
//   2. Zod body validation         → 400
//   3. Resolve caller UUID         → 404
//   4. Fetch request with JOINs    → 404
//   5. Ownership guard (receiver)  → 403
//   6. Status guard (pending only) → 409
//   7. Expiry guard                → 410
//
// Accept path:
//   a. UPDATE collaboration_requests status='accepted'
//   b. INSERT workspace_members (receiver as 'member')
//      → triggers: fn_lock_compensation_terms, fn_update_collab_count
//   c. INSERT system message in workspace chat
//   d. INSERT notification type='collab_accepted' to sender
//
// Reject path:
//   a. UPDATE collaboration_requests status='rejected' + reason
//   b. INSERT notification type='collab_rejected' to sender
// ─────────────────────────────────────────────────────────────────────────────

// ─── JOINed row shape from the raw SQL query ─────────────────────────────────
// The generated Supabase types are stale (lack project_title, responded_at,
// action_data, is_system_message). We define the exact shape we expect from
// the query so TypeScript can verify downstream access.

interface CollabRequestRow {
  id: string
  sender_id: string
  receiver_id: string
  workspace_id: string
  status: string
  expires_at: string | null
  role_needed: string
  message: string
  project_description: string | null
  // Added by team_collaboration_migration.sql:
  project_title: string | null
  workspace_name: string
  sender_name: string
  sender_avatar: string | null
  receiver_name: string
  receiver_avatar: string | null
  payout_amount?: string | null
  payout_type?: string | null
  payout_terms?: string | null
}

export async function POST(request: NextRequest) {
  const logErr = (label: string, errObj: any) => {
    console.error(`[collab/respond:${label}]`, JSON.stringify(errObj))
  }
  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: Authentication
    // ═══════════════════════════════════════════════════════════════════════

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: Rate limit + Parse & validate body
    // ═══════════════════════════════════════════════════════════════════════

    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const result = RespondSchema.safeParse(body)
    if (!result.success) {
      logErr('Validation', result.error.flatten())
      return Response.json(
        { error: 'Validation failed', details: result.error.flatten() },
        { status: 400 },
      )
    }

    const { request_id, action, rejection_reason } = result.data

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Resolve Supabase UUID for the caller
    //
    // We use the adminClient (service role) to resolve the user by clerk_id
    // to bypass potential RLS recursion or visibility issues during the 
    // sensitive collaboration response phase.
    // ═══════════════════════════════════════════════════════════════════════

    const adminClient = await createAdminClient()

    let { data: dbUser, error: dbUserError } = await adminClient
      .from('users')
      .select('id, full_name, avatar_url, email')
      .eq('clerk_id', clerkId)
      .single()

    // FALLBACK: If clerk_id lookup fails, try to auto-heal by creating the user record
    if (dbUserError || !dbUser) {
      console.warn(`[collab/respond] User not found by clerk_id (${clerkId}), attempting auto-heal...`)
      
      try {
        const clerkUser = await currentUser()
        if (clerkUser) {
          const primaryEmail = clerkUser.emailAddresses[0]?.emailAddress || ''
          const fullName = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') || 'User'
          const username = (clerkUser.username || fullName.toLowerCase().replace(/\s+/g, '_') + '_' + Math.random().toString(36).slice(2, 6)).slice(0, 30)

          const { data: createdUser, error: createError } = await adminClient
            .from('users')
            .insert({
              clerk_id: clerkId,
              full_name: fullName,
              email: primaryEmail,
              username: username,
              avatar_url: clerkUser.imageUrl || null
            })
            .select('id, full_name, avatar_url, email')
            .single()

          if (!createError && createdUser) {
            console.log(`[collab/respond] Auto-healed user record for ${clerkId}`)
            dbUser = createdUser
          } else {
            console.error('[collab/respond] Auto-heal failed:', createError)
          }
        }
      } catch (err) {
        console.error('[collab/respond] Clerk fallback failed:', err)
      }

      if (!dbUser) {
        logErr('UserLookupFail', { 
          dbUserError, 
          clerkId,
          hint: 'User record missing and auto-heal failed. Ensure user has completed onboarding.'
        })
        
        return Response.json(
          { error: 'User not found', message: 'Your user profile could not be resolved. Please ensure you are fully logged in and have completed onboarding.' },
          { status: 404 },
        )
      }
    }

    const user = dbUser as any

    const supabase = await createClient()

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3b: Fetch the collaboration request with full JOINed context
    //
    // Uses adminClient for the raw SQL query because:
    //   1. RLS on collaboration_requests only allows receiver to SELECT
    //   2. We need JOINed data from workspaces + users
    //   3. The generated types lack project_title — raw query avoids type issues
    // ═══════════════════════════════════════════════════════════════════════

    const { data: collabRequestData, error: fetchError } = await adminClient.rpc(
      'get_collab_request_context' as any,
      { p_request_id: request_id }
    )

    let collabRequest: CollabRequestRow | null = collabRequestData as any

    // Fallback: if the RPC doesn't exist or fails, use a direct query with JOINs
    if (fetchError || !collabRequest) {
      console.warn('[collab/respond] RPC failed or returned no data, using fallback query...', fetchError)
      
      const { data: crRow, error: crError } = await adminClient
        .from('collaboration_requests')
        .select('*')
        .eq('id', request_id)
        .single()

      if (crError || !crRow) {
        return Response.json(
          { error: 'Not found', message: 'Collaboration request not found.' },
          { status: 404 },
        )
      }

      // Resolve workspace name
      const { data: wsRow } = await adminClient
        .from('workspaces')
        .select('name')
        .eq('id', crRow.workspace_id)
        .single()

      // Resolve sender profile
      const { data: senderRow } = await adminClient
        .from('users')
        .select('full_name, avatar_url')
        .eq('id', crRow.sender_id)
        .single()

      // Resolve receiver profile
      const { data: receiverRow } = await adminClient
        .from('users')
        .select('full_name, avatar_url')
        .eq('id', crRow.receiver_id)
        .single()

      collabRequest = {
        id: crRow.id,
        sender_id: crRow.sender_id,
        receiver_id: crRow.receiver_id,
        workspace_id: crRow.workspace_id,
        status: crRow.status ?? 'pending',
        expires_at: crRow.expires_at,
        role_needed: crRow.role_needed,
        message: crRow.message,
        project_description: crRow.project_description ?? null,
        project_title: (crRow as any).project_title ?? null,
        workspace_name: wsRow?.name ?? 'Workspace',
        sender_name: senderRow?.full_name ?? 'Someone',
        sender_avatar: senderRow?.avatar_url ?? null,
        receiver_name: receiverRow?.full_name ?? user.full_name,
        receiver_avatar: receiverRow?.avatar_url ?? user.avatar_url,
        payout_amount: (crRow as any).payout_amount ?? null,
        payout_type: (crRow as any).payout_type ?? null,
        payout_terms: (crRow as any).payout_terms ?? null,
      }
    }

    if (!collabRequest) {
      logErr('NotFound', { request_id })
      return Response.json(
        { error: 'Not found', message: 'Collaboration request not found.' },
        { status: 404 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: Security checks
    // ═══════════════════════════════════════════════════════════════════════

    // 4a. Role-based access control:
    //     - Sender can CANCEL their own pending request
    //     - Receiver can ACCEPT or REJECT
    const isSender   = collabRequest.sender_id === user.id
    const isReceiver = collabRequest.receiver_id === user.id

    if (action === 'cancelled' && !isSender) {
      return Response.json(
        { error: 'Forbidden', message: 'Only the sender can cancel their collaboration request.' },
        { status: 403 },
      )
    }

    if ((action === 'accepted' || action === 'rejected') && !isReceiver) {
      logErr('Forbidden', { isReceiver, currentUser: user.id, receiver: collabRequest.receiver_id })
      return Response.json(
        {
          error: 'Forbidden',
          message: 'Only the recipient of a collaboration request can accept or reject it.',
        },
        { status: 403 },
      )
    }

    // 4b. Only pending requests can be acted on
    if (collabRequest.status !== 'pending') {
      return Response.json(
        {
          error: 'Conflict',
          message: `This request has already been ${collabRequest.status} and cannot be changed.`,
          current_status: collabRequest.status,
        },
        { status: 409 },
      )
    }

    // 4c. Expiry guard
    if (collabRequest.expires_at && new Date(collabRequest.expires_at) < new Date()) {
      // Best-effort: mark as expired in DB
      void adminClient
        .from('collaboration_requests')
        .update({ status: 'expired' } as never)
        .eq('id', request_id)

      return Response.json(
        {
          error: 'Gone',
          message: 'This collaboration request has expired and can no longer be acted on.',
          expired_at: collabRequest.expires_at,
        },
        { status: 410 },
      )
    }

    // Extract common values for notification payloads
    const {
      workspace_id,
      workspace_name,
      sender_name,
      sender_avatar,
      receiver_name,
      receiver_avatar,
      project_title,
    } = collabRequest

    // ═══════════════════════════════════════════════════════════════════════
    // CANCEL PATH (sender cancels their pending request)
    // ═══════════════════════════════════════════════════════════════════════

    if (action === 'cancelled') {
      // ── 1. Check member count ──────────────────────────────────────────
      const { count: memberCount, error: countError } = await adminClient
        .from('workspace_members')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', workspace_id)

      if (countError) {
        console.error('[collab/respond] count member error:', countError)
      }

      const isOnlyOwner = memberCount === 1
      let wasDeleted = false

      if (isOnlyOwner) {
        // ── 2. Delete workspace (cascades to members/requests) ──────────
        const { error: deleteWsError } = await adminClient
          .from('workspaces')
          .delete()
          .eq('id', workspace_id)

        if (deleteWsError) {
          console.error('[collab/respond] workspace DELETE error:', deleteWsError)
          // Fallback to just cancelling the request if delete fails
          await adminClient
            .from('collaboration_requests')
            .update({ status: 'cancelled' } as never)
            .eq('id', request_id)
        } else {
          wasDeleted = true
        }
      } else {
        // ── 3. Just cancel the request (other members exist) ─────────────
        const { error: cancelError } = await adminClient
          .from('collaboration_requests')
          .update({ status: 'cancelled' } as never)
          .eq('id', request_id)
          .eq('status', 'pending')

        if (cancelError) {
          console.error('[collab/respond] cancel UPDATE error:', cancelError)
          return Response.json(
            { error: 'Failed to cancel request', details: cancelError.message },
            { status: 500 },
          )
        }
      }

      // ── 4. Notify receiver ──────────────────────────────────────────────
      const detailedMessage = wasDeleted
        ? `${sender_name} cancelled the invitation and the team workspace has been permanently deleted.`
        : `${sender_name} cancelled their collaboration request.`

      await adminClient
        .from('notifications')
        .insert({
          user_id: collabRequest.receiver_id,
          type: 'collab_rejected',
          reference_id: wasDeleted ? null : request_id,
          reference_type: 'collaboration_request',
          message: detailedMessage,
          action_data: { 
            sender_name, 
            workspace_name, 
            workspace_id,
            was_deleted: wasDeleted 
          },
        } as never)

      return Response.json(
        { success: true, action: 'cancelled', request_id, was_deleted: wasDeleted },
        { status: 200 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // REJECT PATH
    // ═══════════════════════════════════════════════════════════════════════

    if (action === 'rejected') {
      // ── a. Mark rejected ────────────────────────────────────────────────
      const { error: updateError } = await adminClient
        .from('collaboration_requests')
        .update({
          status: 'rejected',
          rejection_reason: rejection_reason ?? null,
        } as never)
        .eq('id', request_id)
        .eq('status', 'pending') // optimistic concurrency guard

      if (updateError) {
        console.error('[collab/respond] reject UPDATE error:', updateError)
        return Response.json(
          { error: 'Failed to reject request', details: updateError.message },
          { status: 500 },
        )
      }

      // ── b. Notify sender ────────────────────────────────────────────────
      const rejectActionData = {
        sender_id: user.id,
        sender_name: receiver_name,
        sender_avatar: receiver_avatar,
        workspace_name,
        workspace_id,
        project_title: project_title ?? null,
        rejection_reason: rejection_reason ?? null,
      }

      const { error: notifError } = await adminClient
        .from('notifications')
        .insert({
          user_id: collabRequest.sender_id,
          sender_id: user.id, // Explicitly set the sender_id for RLS/JOINs
          type: 'collab_rejected',
          reference_id: request_id,
          reference_type: 'collaboration_requests', // Fixed plural mismatch
          message: `${receiver_name} declined your collaboration request.`,
          action_data: rejectActionData,
        } as never)

      if (notifError) {
        console.warn('[collab/respond] reject notification INSERT warn:', notifError)
      }

      // ── c. Mark receiver's notification as handled ──────────────────────
      await adminClient
        .from('notifications')
        .update({
          handled: true,
          status: 'rejected'
        } as any)
        .eq('user_id', user.id)
        .eq('type', 'collab_request')
        .eq('reference_id', request_id)
        .eq('handled', false)

      return Response.json(
        {
          success: true,
          action: 'rejected',
          request_id,
          rejection_reason: rejection_reason ?? null,
        },
        { status: 200 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // ACCEPT PATH
    // ═══════════════════════════════════════════════════════════════════════

    // ── 1. UPDATE collaboration_requests → 'accepted' ─────────────────────
    // responded_at is auto-set by trigger fn_collab_responded_at

    const { error: acceptUpdateError } = await adminClient
      .from('collaboration_requests')
      .update({ status: 'accepted' } as never)
      .eq('id', request_id)
      .eq('status', 'pending') // optimistic concurrency guard

    if (acceptUpdateError) {
      console.error('[collab/respond] accept UPDATE error:', acceptUpdateError)
      return Response.json(
        { error: 'Failed to accept request', details: acceptUpdateError.message },
        { status: 500 },
      )
    }

    // ── 2. UPSERT workspace_members ────────────────────────────────────────
    // We use UPSERT instead of INSERT to handle users who were previously 
    // removed or left the workspace. This ensures they are reactivated as 'active'.
    // Triggers fire automatically:
    //   fn_lock_compensation_terms → workspace.terms_locked = TRUE, workspace_status = 'active'
    //   fn_update_collab_count     → both users' collab_count incremented

    const { error: memberError } = await adminClient
      .from('workspace_members')
      .upsert({
        workspace_id,
        user_id: user.id,
        role: 'member',
        status: 'active',
        // project_role added by team migration — not in generated types
        ...(collabRequest.role_needed
          ? { project_role: collabRequest.role_needed }
          : {}),
        ...((collabRequest as any).payout_amount ? { payout_amount: (collabRequest as any).payout_amount } : {}),
        ...((collabRequest as any).payout_type ? { payout_type: (collabRequest as any).payout_type } : {}),
        ...((collabRequest as any).payout_terms ? { payout_terms: (collabRequest as any).payout_terms } : {}),
      }, {
        onConflict: 'workspace_id,user_id'
      } as any)

    if (memberError) {
      console.error('[collab/respond] workspace_members UPSERT error:', memberError)
      // Roll back the status change so request remains actionable
      void adminClient
        .from('collaboration_requests')
        .update({ status: 'pending' } as never)
        .eq('id', request_id)
      return Response.json(
        { error: 'Failed to add to workspace', details: memberError.message },
        { status: 500 },
      )
    }

    // 4.6 Log activity
    await adminClient.rpc('fn_log_workspace_activity' as any, {
      p_workspace_id: workspace_id,
      p_user_id:      user.id,
      p_type:         'joined',
      p_user_name:    user.full_name || 'A user',
      p_user_avatar:  user.avatar_url,
      p_metadata:     {}
    })

    // ── 2b. Safety net: manually activate workspace ────────────────────────
    // The fn_lock_compensation_terms trigger handles this automatically, but
    // we also do it here as a fallback in case the trigger columns don't exist
    // yet (before DEVOCEAN_collab_fix.sql is applied in Supabase).
    const { error: activateError } = await adminClient
      .from('workspaces')
      .update({
        workspace_status: 'active',
        terms_locked: true,
        terms_locked_at: new Date().toISOString(),
      } as never)
      .eq('id', workspace_id)
      .eq('workspace_status', 'pending') // only if still pending (idempotent)

    if (activateError) {
      // Non-fatal — the trigger may have already handled it
      console.warn('[collab/respond] workspace activate UPDATE warn:', activateError)
    }

    // ── 3. INSERT system message in workspace chat ─────────────────────────
    // is_system_message = TRUE bypasses the must_be_encrypted CHECK constraint.
    // (Migration altered constraint to: is_encrypted = TRUE OR is_system_message = TRUE)

    const { error: sysMsgError } = await adminClient
      .from('messages')
      .insert({
        workspace_id,
        sender_id: user.id,
        content: `${receiver_name} joined the workspace`,
        is_encrypted: false,
        // is_system_message added by team migration — not in generated types
        is_system_message: true,
      } as never)

    if (sysMsgError) {
      // Non-fatal — the join itself succeeded. Log and continue.
      console.warn('[collab/respond] system message INSERT warn:', sysMsgError)
    }

    // ── 4. INSERT notification for sender (collab_accepted) ───────────────
    // reference_id = workspace_id (not request_id) so the toast can link directly
    // to /active-team/{workspace_id}.

    const acceptActionData = {
      sender_id: user.id,
      sender_name: receiver_name,
      sender_avatar: receiver_avatar,
      workspace_id,
      workspace_name,
      project_title: project_title ?? null,
    }

    const { error: notifError } = await adminClient
      .from('notifications')
      .insert({
        user_id: collabRequest.sender_id,
        sender_id: user.id, // Explicitly set the sender_id for RLS/JOINs
        type: 'collab_accepted',
        reference_id: workspace_id,
        reference_type: 'workspace',
        message: `${receiver_name} accepted your collaboration request!`,
        action_data: acceptActionData,
      } as never)

    if (notifError) {
      console.warn('[collab/respond] accept notification INSERT warn:', notifError)
    }

    // ── 5. Mark receiver's notification as handled ──────────────────────
    await adminClient
      .from('notifications')
      .update({
        handled: true,
        status: 'accepted'
      } as any)
      .eq('user_id', user.id)
      .eq('type', 'collab_request')
      .eq('reference_id', request_id)
      .eq('handled', false)

    // ═══════════════════════════════════════════════════════════════════════
    // Return success
    // ═══════════════════════════════════════════════════════════════════════

    return Response.json(
      {
        success: true,
        action: 'accepted',
        request_id,
        workspace_id,
        workspace_name,
      },
      { status: 200 },
    )
  } catch (err) {
    console.error('[collab/respond] Unexpected error:', err)
    logErr('Exception', err)
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}

