import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse, checkAccountStatus } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const RespondSchema = z.union([
  // ACCEPTED — workspace_id is required
  z.object({
    action:       z.literal('ACCEPTED'),
    workspace_id: z.string().uuid({ message: 'workspace_id is required when accepting a proposal' }),
    close_role:   z.boolean().optional(),
    owner_note:   z.string().max(300).optional(),
  }),
  // REJECTED or UNDER_REVIEW — workspace_id not needed
  z.object({
    action:       z.enum(['REJECTED', 'UNDER_REVIEW']),
    workspace_id: z.string().uuid().optional(),
    owner_note:   z.string().max(300).optional(),
  }),
])

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/expertise-hub/proposals/[proposalId]/respond
//
// Owner responds to a proposal: ACCEPTED | REJECTED | UNDER_REVIEW
//
// ACCEPTED flow (transactional):
//   1. Update proposal status + joined_workspace_id
//   2. INSERT workspace_members
//   3. INSERT system message in workspace chat
//   4. INSERT activity logs (PROPOSAL_ACCEPTED + DEVELOPER_JOINED_TEAM)
//   5. INSERT notification for developer
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ proposalId: string }> }
) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const accountCheck = await checkAccountStatus(clerkId)
    if (accountCheck) return accountCheck

    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { proposalId } = await params
    const adminClient = await createAdminClient()

    // ── Fetch proposal with hydrated relations ─────────────────────────────
    const { data: proposal, error: proposalError } = await (adminClient as any)
      .from('expertise_hub_proposals')
      .select(`
        id, post_id, role_id, developer_id, status,
        post:post_id ( id, owner_id, project_title ),
        role:role_id ( id, role_title ),
        developer:developer_id ( id, full_name, avatar_url )
      `)
      .eq('id', proposalId)
      .single()

    if (proposalError || !proposal) {
      return Response.json({ error: 'Proposal not found' }, { status: 404 })
    }

    const p = proposal as any

    // ── Verify requester is post owner ────────────────────────────────────
    if (p.post?.owner_id !== supabaseUserId) {
      return Response.json(
        { error: 'Forbidden — only the post owner can respond to proposals' },
        { status: 403 }
      )
    }

    // ── Guard: can only respond to PENDING or UNDER_REVIEW proposals ──────
    if (!['PENDING', 'UNDER_REVIEW'].includes(p.status)) {
      return Response.json(
        { error: 'ALREADY_RESPONDED', message: `This proposal is already in ${p.status} state.` },
        { status: 422 }
      )
    }

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try { body = await request.json() } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = RespondSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', issues: parsed.error.flatten() }, { status: 400 })
    }

    const { action, owner_note } = parsed.data
    const now = new Date().toISOString()

    // ═══════════════════════════════════════════════════════════════════════
    // REJECTED / UNDER_REVIEW branch — simple update + notification
    // ═══════════════════════════════════════════════════════════════════════
    if (action === 'REJECTED' || action === 'UNDER_REVIEW') {
      const { error: updateErr } = await (adminClient as any)
        .from('expertise_hub_proposals')
        .update({ status: action, owner_note: owner_note ?? null, responded_at: now, updated_at: now })
        .eq('id', proposalId)

      if (updateErr) {
        return Response.json({ error: updateErr.message }, { status: 500 })
      }

      // Log
      await (adminClient as any).from('expertise_hub_activity_logs').insert({
        post_id:  p.post_id,
        actor_id: supabaseUserId,
        action:   action === 'REJECTED' ? 'PROPOSAL_REJECTED' : 'PROPOSAL_SUBMITTED',
        metadata: { proposal_id: proposalId, developer_id: p.developer_id },
      })

      // Notify developer of rejection
      if (action === 'REJECTED') {
        await adminClient.from('notifications').insert({
          user_id:   p.developer_id,
          sender_id: supabaseUserId,
          type:      'proposal_received', // closest existing enum value — use hub_proposal_rejected if added
          message:   `Your proposal for ${p.role?.role_title} on ${p.post?.project_title} was not selected.`,
          action_data: {
            post_id:       p.post_id,
            role_id:       p.role_id,
            proposal_id:   proposalId,
            role_title:    p.role?.role_title,
            project_title: p.post?.project_title,
          },
          is_read: false,
        })
      }

      return Response.json({ success: true, status: action }, { status: 200 })
    }

    // ═══════════════════════════════════════════════════════════════════════
    // ACCEPTED branch — full transactional flow
    // ═══════════════════════════════════════════════════════════════════════

    const { workspace_id, close_role } = parsed.data as { workspace_id: string; action: 'ACCEPTED'; owner_note?: string; close_role?: boolean }

    // ── Verify owner is a member of the target workspace ──────────────────
    const { data: ownerMembership } = await adminClient
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspace_id)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!ownerMembership) {
      return Response.json(
        { error: 'WORKSPACE_NOT_FOUND', message: 'You are not an active member of the selected workspace.' },
        { status: 403 }
      )
    }

    if (!['owner', 'admin'].includes(ownerMembership.role as string)) {
      return Response.json(
        { error: 'INSUFFICIENT_ROLE', message: 'Only workspace owners or admins can add members.' },
        { status: 403 }
      )
    }

    // ── Fetch workspace details ───────────────────────────────────────────
    const { data: workspace } = await adminClient
      .from('workspaces')
      .select('id, name')
      .eq('id', workspace_id)
      .single()

    // ── Pre-check: is developer already an active member? ─────────────────
    const { data: existingMember } = await adminClient
      .from('workspace_members')
      .select('id, status')
      .eq('workspace_id', workspace_id)
      .eq('user_id', p.developer_id)
      .maybeSingle()

    if (existingMember && existingMember.status === 'active') {
      return Response.json(
        {
          success: false,
          error: 'ALREADY_MEMBER',
          message: `${p.developer?.full_name ?? 'This developer'} is already an active member of this workspace.`,
        },
        { status: 200 }
      )
    }

    // ── 1. Update proposal ────────────────────────────────────────────────
    const { error: proposalUpdateErr } = await (adminClient as any)
      .from('expertise_hub_proposals')
      .update({
        status:               'ACCEPTED',
        joined_workspace_id:  workspace_id,
        joined_at:            now,
        responded_at:         now,
        owner_note:           owner_note ?? null,
        updated_at:           now,
      })
      .eq('id', proposalId)

    if (proposalUpdateErr) {
      console.error('[hub/respond] proposal update error:', proposalUpdateErr)
      return Response.json({ error: proposalUpdateErr.message }, { status: 500 })
    }

    // ── Update role if close_role is true ─────────────────────────────────
    if (close_role && p.role_id) {
      const { error: roleUpdateErr } = await (adminClient as any).from('expertise_hub_roles').update({ status: 'closed' }).eq('id', p.role_id)
      if (roleUpdateErr) {
        console.error('[hub/respond] role update error:', roleUpdateErr)
      }
      
      // Reject all other pending proposals for this role
      await (adminClient as any)
        .from('expertise_hub_proposals')
        .update({ status: 'REJECTED', responded_at: now })
        .eq('role_id', p.role_id)
        .in('status', ['PENDING', 'UNDER_REVIEW'])
        .neq('id', proposalId)
    }

    let memberError = null;

    if (existingMember) {
      // Re-activate a previously removed member
      const { error } = await adminClient
        .from('workspace_members')
        .update({ status: 'active', role: 'member', project_role: p.role?.role_title ?? null })
        .eq('id', existingMember.id)
      memberError = error
    } else {
      const { error } = await adminClient
        .from('workspace_members')
        .insert({
          workspace_id,
          user_id:      p.developer_id,
          role:         'member',
          project_role: p.role?.role_title ?? null,
          status:       'active',
        })
      memberError = error
    }

    if (memberError) {
      console.error('[hub/respond] INSERT/UPDATE workspace_members error:', memberError)
      // Best-effort: revert proposal status
      await (adminClient as any)
        .from('expertise_hub_proposals')
        .update({ status: 'PENDING', joined_workspace_id: null, joined_at: null, responded_at: null })
        .eq('id', proposalId)
      return Response.json({ error: 'Failed to add developer to workspace' }, { status: 500 })
    }

    // ── 3. INSERT system message in workspace chat ────────────────────────
    await (adminClient as any)
      .from('messages')
      .insert({
        workspace_id,
        sender_id:        supabaseUserId,
        content:          `${p.developer?.full_name ?? 'A developer'} joined the team via Expertise Hub as ${p.role?.role_title ?? 'a new member'}.`,
        is_system_message: true,
      })

    // ── 4. Log activity ───────────────────────────────────────────────────
    await (adminClient as any).from('expertise_hub_activity_logs').insert([
      {
        post_id:  p.post_id,
        actor_id: supabaseUserId,
        action:   'PROPOSAL_ACCEPTED',
        metadata: { proposal_id: proposalId, developer_id: p.developer_id, workspace_id },
      },
      {
        post_id:  p.post_id,
        actor_id: supabaseUserId,
        action:   'DEVELOPER_JOINED_TEAM',
        metadata: {
          developer_id:  p.developer_id,
          workspace_id,
          role_title:    p.role?.role_title,
          project_title: p.post?.project_title,
        },
      },
    ])

    // ── 5. Notify developer ───────────────────────────────────────────────
    await adminClient.from('notifications').insert({
      user_id:   p.developer_id,
      sender_id: supabaseUserId,
      type:      'proposal_accepted',
      message:   `Your proposal was accepted! You joined ${workspace?.name ?? 'the team'}.`,
      reference_id: p.post_id,
      reference_type: 'hiring_post',
      action_data: {
        workspace_id,
        workspace_name: workspace?.name,
        role_title:     p.role?.role_title,
        post_title:     p.post?.project_title,
        link:           `/workspace/${workspace_id}`
      },
      is_read: false,
    })

    return Response.json(
      {
        success:          true,
        workspace_id,
        workspace_name:   workspace?.name,
        developer_name:   p.developer?.full_name,
      },
      { status: 200 }
    )
  } catch (err: any) {
    console.error('[hub/proposals/[proposalId]/respond] Unexpected error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}
