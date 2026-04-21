import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const ReclaimRequestSchema = z.object({
  message: z.string().max(200, 'Message must be 200 characters or less').optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/workspaces/[workspaceId]/reclaim
//
// Allows a non-owner active member to request ownership of a workspace.
// Creates an ownership_reclaim_requests row and notifies the current owner.
//
// Business rules:
//   - Requester must be an active member (not the current owner)
//   - Only one pending reclaim request per user per workspace at a time
//   - DB constraint: no_self_reclaim (requester_id != current_owner_id)
//
// Guard sequence:
//   1. Clerk auth              → 401
//   2. Zod validation          → 400
//   3. Rate limit              → 429
//   4. Resolve caller UUID     → 404
//   5. Membership + role guard → 403 / 400
//   6. Find current owner      → 500
//   7. Duplicate pending check → 409
//   8. INSERT reclaim request  → 500
//   9. Notify current owner    → non-fatal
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
      // Body is optional for reclaim — message field is optional
      body = {}
    }

    const parsed = ReclaimRequestSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 },
      )
    }

    const { message: reclaimMessage } = parsed.data

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Rate limit
    // ═══════════════════════════════════════════════════════════════════════

    const rateLimitResp = await checkRateLimit(ratelimit, `reclaim:${clerkId}`)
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
    // STEP 5: Verify requester is active member (NOT owner)
    // ═══════════════════════════════════════════════════════════════════════

    const { data: myMembership, error: memberError } = await supabase
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', currentUser.id)
      .eq('status', 'active')
      .maybeSingle()

    if (memberError) {
      console.error('[reclaim] membership check error:', memberError)
      return Response.json(
        { error: 'Failed to verify workspace membership' },
        { status: 500 },
      )
    }

    if (!myMembership) {
      return Response.json(
        { error: 'Forbidden', message: 'You are not an active member of this workspace.' },
        { status: 403 },
      )
    }

    if (myMembership.role === 'owner') {
      return Response.json(
        { error: 'Bad request', message: 'You are already the owner of this workspace.' },
        { status: 400 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: Find current owner
    // ═══════════════════════════════════════════════════════════════════════

    const { data: ownerRow, error: ownerError } = await supabase
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', workspaceId)
      .eq('role', 'owner')
      .eq('status', 'active')
      .maybeSingle()

    if (ownerError || !ownerRow) {
      console.error('[reclaim] owner lookup error:', ownerError)
      return Response.json(
        { error: 'Could not identify the current workspace owner.' },
        { status: 500 },
      )
    }

    const currentOwnerId = ownerRow.user_id

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: Check for existing pending reclaim from same user
    // ═══════════════════════════════════════════════════════════════════════

    const adminClient = await createAdminClient()

    const { data: existingReclaim, error: existingError } = await adminClient
      .from('ownership_reclaim_requests' as never)
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('requester_id', currentUser.id)
      .eq('status', 'pending')
      .maybeSingle()

    if (existingError) {
      console.error('[reclaim] duplicate check error:', existingError)
    }

    if (existingReclaim) {
      return Response.json(
        { error: 'Conflict', message: 'You already have a pending reclaim request for this workspace.' },
        { status: 409 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: INSERT ownership_reclaim_requests (service role)
    // ═══════════════════════════════════════════════════════════════════════

    const { data: reclaimRow, error: reclaimError } = await adminClient
      .from('ownership_reclaim_requests' as never)
      .insert({
        workspace_id:     workspaceId,
        requester_id:     currentUser.id,
        current_owner_id: currentOwnerId,
        status:           'pending',
        message:          reclaimMessage ?? null,
      } as never)
      .select('id')
      .single()

    if (reclaimError || !reclaimRow) {
      console.error('[reclaim] INSERT error:', reclaimError)
      return Response.json(
        { error: reclaimError?.message ?? 'Failed to create reclaim request' },
        { status: 500 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 9: Notify current owner (non-fatal)
    // ═══════════════════════════════════════════════════════════════════════

    const { data: wsRow } = await adminClient
      .from('workspaces')
      .select('name')
      .eq('id', workspaceId)
      .single()

    const workspaceName = wsRow?.name ?? 'your workspace'

    const { error: notifError } = await adminClient
      .from('notifications')
      .insert({
        user_id:        currentOwnerId,
        type:           'ownership_transferred',
        reference_id:   (reclaimRow as { id: string }).id,
        reference_type: 'workspace',
        message:        `${currentUser.full_name} is requesting ownership of ${workspaceName}`,
        action_data: {
          workspace_id:    workspaceId,
          workspace_name:  workspaceName,
          requester_id:    currentUser.id,
          requester_name:  currentUser.full_name,
          requester_avatar: currentUser.avatar_url,
          reclaim_id:      (reclaimRow as { id: string }).id,
        },
      } as never)

    if (notifError) {
      console.warn('[reclaim] notification INSERT warn:', notifError)
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 10: Return success
    // ═══════════════════════════════════════════════════════════════════════

    return Response.json(
      {
        success: true,
        reclaim_id: (reclaimRow as { id: string }).id,
      },
      { status: 201 },
    )
  } catch (err) {
    console.error('[reclaim] Unexpected error:', err)
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}
