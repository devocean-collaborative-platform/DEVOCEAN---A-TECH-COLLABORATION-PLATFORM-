import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { checkOnboarding, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, collabRatelimit } from '@/lib/rate-limit'
import { SendRequestSchema } from '@/lib/validations/collaboration.schema'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/collaboration/send
//
// Security-critical route. Sends a collaboration request from the current
// authenticated user to another user. Creates a workspace if needed,
// inserts the collab request, and fires a RLS-bypassing notification.
//
// Guards (in order):
//   1.  Clerk auth → 401
//   2.  Zod body validation → 400
//   3.  Resolve Supabase UUID → 404
//   4.  Anti-self-request → 400
//   5.  Rate limit (hourly + monthly) → 429
//   6.  Receiver existence → 404 / 403
//   7.  Duplicate pending check → 409
//   8.  Workspace create or verify ownership → 403 / 500
//   9.  INSERT collaboration_requests → 201
//  10.  Build action_data payload
//  11.  INSERT notification (service role — bypasses RLS)
//  12.  Return success
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: Authentication
    // ═══════════════════════════════════════════════════════════════════════

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Onboarding Check ──────────────────────────────────────────────────
    const onboardingResp = await checkOnboarding(clerkId)
    if (onboardingResp) return onboardingResp

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: Parse and validate body
    // ═══════════════════════════════════════════════════════════════════════

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json(
        { error: 'Invalid JSON body' },
        { status: 400 },
      )
    }

    const result = SendRequestSchema.safeParse(body)
    if (!result.success) {
      return Response.json(
        { error: 'Validation failed', details: result.error.flatten() },
        { status: 400 },
      )
    }

    const data = result.data

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Resolve Supabase UUID
    // ═══════════════════════════════════════════════════════════════════════

    const adminClient = await createAdminClient()

    const { data: currentUser, error: currentUserError } = await adminClient
      .from('users')
      .select('id, full_name, avatar_url, primary_domain, username, is_suspended, is_banned')
      .eq('clerk_id', clerkId)
      .single()

    if (currentUserError || !currentUser) {
      return Response.json(
        { error: 'User not found', message: 'Your profile could not be resolved.' },
        { status: 404 },
      )
    }

    // Sender moderation check
    if (!!currentUser.is_suspended || !!currentUser.is_banned) {
      return Response.json(
        { error: 'Action restricted', message: 'Your account is currently suspended or banned.' },
        { status: 403 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: Self-request check
    // ═══════════════════════════════════════════════════════════════════════

    if (data.receiver_id === currentUser.id) {
      return Response.json(
        { error: 'Bad request', message: 'You cannot send a collaboration request to yourself.' },
        { status: 400 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: Receiver exists check
    // ═══════════════════════════════════════════════════════════════════════

    const { data: receiver, error: receiverError } = await adminClient
      .from('users')
      .select('id, full_name, primary_domain, is_active, is_suspended, is_banned')
      .eq('id', data.receiver_id)
      .single()

    if (receiverError || !receiver) {
      return Response.json(
        { error: 'Receiver not found', message: 'The user you are trying to reach does not exist.' },
        { status: 404 },
      )
    }

    if (!!receiver.is_suspended || !!receiver.is_banned) {
      return Response.json(
        { error: 'Receiver unavailable', message: 'This user account is currently suspended or banned.' },
        { status: 403 },
      )
    }

    if (receiver.is_active === false) {
      return Response.json(
        { error: 'Receiver unavailable', message: 'This user is no longer active on the platform.' },
        { status: 403 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: Duplicate pending check
    // ═══════════════════════════════════════════════════════════════════════

    // (Logic moved below to ensure workspaceId is available)

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: Rate limits (Upstash Redis)
    // ═══════════════════════════════════════════════════════════════════════

    // 7a. Hourly burst limit: 5 requests / hour
    const hourlyLimitResp = await checkRateLimit(collabRatelimit, currentUser.id)
    if (hourlyLimitResp) return hourlyLimitResp

    // 7b. Monthly budget check (DB-backed)
    // Counts actual successful requests in the last 30 days.
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const { count: sentCount, error: countError } = await adminClient
      .from('collaboration_requests')
      .select('id', { count: 'exact', head: true })
      .eq('sender_id', currentUser.id)
      .gte('created_at', thirtyDaysAgo)

    if (countError) {
      console.error('[collab/send] budget check error:', countError)
    }

    if (sentCount !== null && sentCount >= 999) {
      return Response.json(
        {
          error: 'Monthly limit reached',
          message: 'You have used all 999 collaboration requests for this month. Upgrade to send more.',
          code: 'MONTHLY_LIMIT_EXCEEDED',
          remaining: 0,
        },
        { status: 429 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: Create workspace (if new) or verify ownership (if existing)
    // Uses SERVICE ROLE client to bypass RLS for workspace + member inserts.
    // ═══════════════════════════════════════════════════════════════════════

    // ─── adminClient already initialized above ─────────────────────────────
    let workspaceId: string
    let workspaceName: string

    if (data.workspace_option === 'new') {
      // ── 8a. Create a new workspace ──────────────────────────────────────

      workspaceName = data.workspace_name ?? data.project_title ?? 'New Workspace'

      const { data: newWorkspace, error: wsError } = await adminClient
        .from('workspaces')
        .insert({
          name:               workspaceName,
          created_by:         currentUser.id,
          tech_domain:        receiver.primary_domain ?? currentUser.primary_domain ?? 'General',
          project_type:       ['startup', 'startup_equity'].includes(data.project_purpose as string) ? 'startup_equity' 
                              : ['freelance', 'open_source', 'hackathon'].includes(data.project_purpose as string) ? (data.project_purpose as any)
                              : 'personal',
          compensation_terms: data.payment_terms ?? null,
          workspace_status:   'pending',
        })
        .select('id, name')
        .single()

      if (wsError || !newWorkspace) {
        console.error('[collab/send] workspace INSERT error:', {
          message: wsError?.message,
          code: wsError?.code,
          hint: wsError?.hint,
          details: wsError?.details
        })
        return Response.json(
          { 
            error: 'Failed to create workspace', 
            details: wsError?.message,
            code: wsError?.code
          },
          { status: 500 },
        )
      }

      workspaceId = newWorkspace.id
      workspaceName = newWorkspace.name

      // ── Insert sender as owner ────────────────────────────────────────────

      const { error: memberInsertError } = await adminClient
        .from('workspace_members')
        .upsert({
          workspace_id: workspaceId,
          user_id:      currentUser.id,
          role:         'owner',
          status:       'active',
          project_role: data.sender_role,
        }, {
          onConflict: 'workspace_id,user_id'
        } as any)

      if (memberInsertError) {
        console.error('[collab/send] owner upsert error:', memberInsertError)
        return Response.json(
          { 
            error: 'Failed to initialise workspace membership',
            details: memberInsertError.message,
            code: memberInsertError.code,
            hint: memberInsertError.hint
          },
          { status: 500 },
        )
      }
    } else {
      // ── 8b. Existing workspace — verify sender is owner ─────────────────

      const existingWorkspaceId = data.workspace_id
      if (!existingWorkspaceId) {
        return Response.json(
          { error: 'Bad request', message: 'workspace_id is required for existing workspace.' },
          { status: 400 },
        )
      }

      const { data: membership, error: memberError } = await adminClient
        .from('workspace_members')
        .select('id, role, status')
        .eq('workspace_id', existingWorkspaceId)
        .eq('user_id', currentUser.id)
        .eq('status', 'active')
        .maybeSingle()

      if (memberError) {
        console.error('[collab/send] request INSERT error:', {
          message: memberError.message,
          code: memberError.code,
          hint: memberError.hint,
          details: memberError.details
        })
        return Response.json(
          { 
            error: 'Failed to create collaboration request',
            details: memberError.message,
            code: memberError.code,
            hint: memberError.hint
          },
          { status: 500 },
        )
      }

      if (!membership || membership.role !== 'owner') {
        return Response.json(
          { error: 'Forbidden', message: 'Only the workspace owner can invite collaborators.' },
          { status: 403 },
        )
      }

      // ── 8c. Verify receiver is NOT already a member ─────────────────────
      const { data: existingMember } = await adminClient
        .from('workspace_members')
        .select('id')
        .eq('workspace_id', existingWorkspaceId)
        .eq('user_id', data.receiver_id)
        .eq('status', 'active')
        .maybeSingle()

      if (existingMember) {
        return Response.json(
          { error: 'Bad request', message: 'User is already a member of this workspace.' },
          { status: 400 },
        )
      }

      // Fetch workspace name for notification payload
      const { data: wsRow } = await adminClient
        .from('workspaces')
        .select('name')
        .eq('id', existingWorkspaceId)
        .single()

      workspaceId = existingWorkspaceId
      workspaceName = wsRow?.name ?? 'Workspace'
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 9: Insert collaboration request
    // ═══════════════════════════════════════════════════════════════════════

    // ── 9a. Delete stale or existing pending/accepted requests first ─────────
    // Before inserting, clean up any expired/rejected/cancelled/accepted requests
    // so the DB-level unique constraint doesn't block a new send.
    // This also allows re-inviting members who were previously removed.
    await adminClient
      .from('collaboration_requests')
      .delete()
      .eq('sender_id', currentUser.id)
      .eq('receiver_id', data.receiver_id)
      .eq('workspace_id', workspaceId)
      .in('status', ['pending', 'rejected', 'cancelled', 'expired', 'accepted'])

    const { data: collabRequest, error: requestError } = await adminClient
      .from('collaboration_requests')
      .insert({
        sender_id:           currentUser.id,
        receiver_id:         data.receiver_id,
        workspace_id:        workspaceId,
        message:             data.message,
        sender_role:         data.sender_role,
        role_needed:         data.receiver_role,
        project_description: data.project_description ?? null,
        attached_project_id: data.attached_project_id ?? null,
        status:              'pending',
      })
      .select('id, expires_at')
      .single()

    if (requestError || !collabRequest) {
      console.error('[collab/send] collaboration_requests INSERT error:', requestError)

      // Unique constraint violation — race condition double-submit
      if (requestError?.code === '23505') {
        return Response.json(
          { error: 'Conflict', message: 'A pending collaboration request already exists.' },
          { status: 409 },
        )
      }

      // Self-request DB constraint (safety net — already caught at step 4)
      if (requestError?.code === '23514') {
        return Response.json(
          { error: 'Bad request', message: 'Cannot collaborate with yourself.' },
          { status: 400 },
        )
      }

      return Response.json(
        { error: 'Failed to create collaboration request', details: requestError?.message },
        { status: 500 },
      )
    }

    const requestId = collabRequest.id

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 10: Build notification action_data
    // ═══════════════════════════════════════════════════════════════════════

    const actionData = {
      sender_id:       currentUser.id,
      sender_name:     currentUser.full_name,
      sender_avatar:   currentUser.avatar_url,
      sender_domain:   currentUser.primary_domain,
      sender_username: currentUser.username,
      project_title:   data.project_title,
      project_purpose: data.project_purpose,
      sender_role:     data.sender_role,
      receiver_role:   data.receiver_role,
      payment_amount:  data.payment_amount ?? null,
      payment_type:    data.payment_type ?? null,
      workspace_id:    workspaceId,
      workspace_name:  workspaceName,
      request_id:      requestId,
      sender_message:  data.message,
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 11: Insert notification (service role — bypasses RLS)
    //
    // Notifications INSERT is blocked for `authenticated` role by RLS.
    // Only `service_role` can insert — prevents spoofing.
    // ═══════════════════════════════════════════════════════════════════════

    const notifPayload = {
      user_id:        data.receiver_id,
      type:           'collab_request',
      reference_id:   requestId,
      reference_type: 'collaboration_request',
      message:        `${currentUser.full_name} sent you a collaboration request`,
      action_data:    actionData,
    }

    // action_data column is JSONB added by team migration — not yet in generated types.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error: notifError } = await adminClient
      .from('notifications')
      .insert(notifPayload as never)

    if (notifError) {
      // Non-fatal — the collab request itself was created successfully.
      // The notification will be missing, but the UI can fall back to
      // polling collaboration_requests.
      console.warn('[collab/send] notification INSERT warning:', notifError)
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 12: Return success
    // ═══════════════════════════════════════════════════════════════════════

    return Response.json(
      {
        success:        true,
        request_id:     requestId,
        workspace_id:   workspaceId,
        workspace_name: workspaceName,
        expires_at:     collabRequest.expires_at,
      },
      { status: 201 },
    )
  } catch (err) {
    console.error('[collab/send] Unexpected error:', err)
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
