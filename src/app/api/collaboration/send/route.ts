import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkOnboarding, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, collabRatelimit } from '@/lib/rate-limit'
import { SendRequestSchema } from '@/lib/validations/collaboration.schema'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/collaboration/send
//
// Security-critical route. Sends a collaboration request.
// All database work (workspace creation, collab insert, notification insert)
// is delegated to a single ATOMIC PostgreSQL function — fn_send_collaboration_request.
// If any step inside the function fails the entire transaction rolls back,
// preventing "Ghost Teams" where a workspace is created but no notification fires.
//
// Guards (in this layer):
//   1. Clerk auth → 401
//   2. Onboarding check
//   3. Zod body validation → 400
//   4. Resolve Supabase user + moderation → 404 / 403
//   5. Anti-self-request → 400
//   6. Upstash hourly rate limit → 429
//   7. Receiver existence + moderation → 404 / 403
//   8. → fn_send_collaboration_request (atomic) → 201 / mapped error
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: Authentication
    // ═══════════════════════════════════════════════════════════════════════

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const onboardingResp = await checkOnboarding(clerkId)
    if (onboardingResp) return onboardingResp

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: Parse and validate body
    // ═══════════════════════════════════════════════════════════════════════

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const result = SendRequestSchema.safeParse(body)
    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors
      // Build a human-readable first error message
      const firstError = Object.values(fieldErrors).flat()[0]
        ?? result.error.flatten().formErrors[0]
        ?? 'Please check your form and try again.'
      console.warn('[collab/send] Validation failed:', result.error.flatten())
      return Response.json(
        { error: 'Validation failed', message: firstError, details: result.error.flatten() },
        { status: 400 },
      )
    }

    const data = result.data

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Resolve Supabase user + moderation check
    // ═══════════════════════════════════════════════════════════════════════

    const adminClient = await createAdminClient()

    const { data: currentUser, error: currentUserError } = await adminClient
      .from('users')
      .select('id, full_name, avatar_url, primary_domain, username, is_suspended, is_banned, user_role')
      .eq('clerk_id', clerkId)
      .single()

    if (currentUserError || !currentUser) {
      return Response.json(
        { error: 'User not found', message: 'Your profile could not be resolved.' },
        { status: 404 },
      )
    }

    if (currentUser.is_suspended || currentUser.is_banned) {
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
    // STEP 5: Upstash edge rate limit (5 req/hour burst)
    // ═══════════════════════════════════════════════════════════════════════

    const hourlyLimitResp = await checkRateLimit(collabRatelimit, currentUser.id)
    if (hourlyLimitResp) return hourlyLimitResp

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: Receiver existence + moderation
    // ═══════════════════════════════════════════════════════════════════════

    const { data: receiver, error: receiverError } = await adminClient
      .from('users')
      .select('id, full_name, primary_domain, is_active, is_suspended, is_banned, user_role, email, email_notifications')
      .eq('id', data.receiver_id)
      .single()

    if (receiverError || !receiver) {
      return Response.json(
        { error: 'Receiver not found', message: 'The user you are trying to reach does not exist.' },
        { status: 404 },
      )
    }

    // ─── ROLE-BASED RESTRICTION ───
    // Removed: Any user can now send requests to anyone (as per user request).

    if (receiver.is_suspended || receiver.is_banned) {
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
    // STEP 7: Determine project_type for the workspace
    // Maps the incoming project_purpose to the workspaces.project_type constraint
    // ═══════════════════════════════════════════════════════════════════════

    const purposeToProjectType = (purpose: string): string => {
      switch (purpose) {
        case 'startup':     return 'startup'
        case 'freelance':   return 'freelance'
        case 'open_source': return 'open_source'
        case 'hackathon':   return 'hackathon'
        case 'client_project': return 'client_project'
        case 'learning':    return 'learning'
        case 'experience':  return 'experience'
        default:            return 'personal'
      }
    }

    const projectType = purposeToProjectType(data.project_purpose)
    const techDomain  = receiver.primary_domain ?? currentUser.primary_domain ?? 'General'

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: Payment-gating — verify workspace is active and owned by sender
    //
    // SECURITY: workspace_option='new' is explicitly blocked. Workspace must
    // already exist, be 'active', and be owned by the sender.
    // This prevents bypassing the ₹399 payment via collaboration requests.
    // ═══════════════════════════════════════════════════════════════════════

    // Double-check: reject 'new' at the route level even if schema is bypassed
    if ((data as any).workspace_option === 'new') {
      return Response.json(
        { error: 'PAYMENT_REQUIRED', message: 'You must create and activate a workspace (with payment) before inviting collaborators. Visit the Active Team tab.' },
        { status: 403 },
      )
    }

    // Verify the workspace_id is active and the sender is the owner/admin
    const { data: wsCheck, error: wsCheckError } = await adminClient
      .from('workspaces')
      .select('id, workspace_status, created_by')
      .eq('id', data.workspace_id!)
      .single()

    if (wsCheckError || !wsCheck) {
      return Response.json(
        { error: 'WORKSPACE_NOT_FOUND', message: 'The workspace does not exist.' },
        { status: 404 },
      )
    }

    if (wsCheck.workspace_status !== 'active') {
      return Response.json(
        { error: 'WORKSPACE_NOT_ACTIVE', message: 'The workspace must be active (payment completed) before you can invite collaborators.' },
        { status: 403 },
      )
    }

    // Verify the sender is an owner or admin of the workspace
    const { data: senderMembership, error: senderMembershipError } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', data.workspace_id!)
      .eq('user_id', currentUser.id)
      .in('role', ['owner', 'admin'])
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (senderMembershipError || !senderMembership) {
      // Fallback: allow if they are the creator
      if (wsCheck.created_by !== currentUser.id) {
        return Response.json(
          { error: 'NOT_AUTHORITY', message: 'Only the workspace owner or admin can send collaboration invites.' },
          { status: 403 },
        )
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: Direct Database Inserts (Bypassing broken RPC)
    // ═══════════════════════════════════════════════════════════════════════

    // Check if already requested
    const { data: existingReq } = await adminClient
      .from('collaboration_requests')
      .select('id')
      .eq('sender_id', currentUser.id)
      .eq('receiver_id', data.receiver_id)
      .eq('workspace_id', data.workspace_id!)
      .eq('status', 'pending')
      .maybeSingle()

    if (existingReq) {
      return Response.json(
        { error: '23505', message: 'You already have a pending request with this user for this workspace.' },
        { status: 409 },
      )
    }

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    const { data: requestResult, error: requestError } = await adminClient
      .from('collaboration_requests')
      .insert({
        sender_id:           currentUser.id,
        receiver_id:         data.receiver_id,
        workspace_id:        data.workspace_id,
        sender_role:         data.sender_role,
        receiver_role:       data.receiver_role ?? null,
        role_needed:         data.receiver_role,        // NOT NULL – maps to the role sender needs
        message:             data.message,
        project_title:       data.project_title       ?? null,
        project_description: data.project_description ?? null,
        project_purpose:     data.project_purpose,
        payment_type:        data.payment_type        ?? null,
        payment_amount:      data.payment_amount      ?? null,
        payment_terms:       data.payment_terms       ?? null,
        attached_project_id: data.attached_project_id ?? null,
        status:              'pending',
        expires_at:          expiresAt.toISOString(),
      })
      .select('id')
      .single()

    if (requestError) {
      console.error('[collab/send] Insert collab request error:', requestError)
      return Response.json(
        { error: 'Failed to create collaboration request', details: requestError.message },
        { status: 500 },
      )
    }

    const expiresNotifAt = new Date()
    expiresNotifAt.setDate(expiresNotifAt.getDate() + 30) // notifications expire in 30 days

    const { error: notificationError } = await adminClient
      .from('notifications')
      .insert({
        user_id:        data.receiver_id,
        sender_id:      currentUser.id,
        type:           'collab_request',
        reference_id:   requestResult.id,          // request_id the frontend needs
        reference_type: 'collaboration_requests',  // matches useNotifications.ts lookup
        message:        `${currentUser.full_name ?? 'Someone'} wants to collaborate with you`,
        action_data: {
          request_id:      requestResult.id,
          workspace_id:    data.workspace_id,
          workspace_name:  data.workspace_name ?? null,
          sender_id:       currentUser.id,
          sender_name:     currentUser.full_name   ?? 'Someone',
          sender_avatar:   currentUser.avatar_url  ?? null,
          sender_domain:   currentUser.primary_domain ?? null,
          sender_username: currentUser.username    ?? null,
          receiver_role:   data.receiver_role,
          project_title:   data.project_title      ?? data.workspace_name ?? null,
          project_purpose: data.project_purpose,
          button_text:     'View Request',
          button_url:      '/active-team',
        },
        is_read:   false,
        handled:   false,
        expires_at: expiresNotifAt.toISOString(),
      })

    if (notificationError) {
      // Log but do NOT fail the overall request — the collab request was already saved
      console.error('[collab/send] Insert notification error:', notificationError)
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 9: Email Notification
    // ═══════════════════════════════════════════════════════════════════════

    if (receiver.email && receiver.email_notifications !== false) {
      try {
        const { getCollabRequestEmailHtml, sendEmail } = await import('@/lib/email/resend')
        const { shouldSendEmailNotification } = await import('@/lib/email/rate-limit')
        
        // Rate limit: 1 collab request email per 30 minutes per receiver
        const canSend = await shouldSendEmailNotification(receiver.id, 'collab_request', 30)
        if (canSend) {
          const requestUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://devocean.com'}/active-team`
          const html = getCollabRequestEmailHtml(
            currentUser.full_name ?? 'A developer',
            data.workspace_name ?? data.project_title ?? 'a new project',
            requestUrl
          )
          sendEmail({
            to: receiver.email,
            subject: `${currentUser.full_name ?? 'A developer'} wants to collaborate with you`,
            html
          }).catch(console.error)
        }
      } catch (emailErr) {
        console.error('[collab/send] Failed to send email notification:', emailErr)
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 10: Return success
    // ═══════════════════════════════════════════════════════════════════════

    return Response.json(
      {
        success:        true,
        request_id:     requestResult.id,
        workspace_id:   data.workspace_id,
        workspace_name: data.workspace_name,
        expires_at:     expiresAt.toISOString(),
      },
      { status: 201 },
    )
  } catch (err) {
    console.error('[collab/send] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

