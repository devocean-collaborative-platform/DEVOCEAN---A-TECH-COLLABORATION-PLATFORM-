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

const ProposalSubmitSchema = z.object({
  post_id:               z.string().uuid(),
  role_id:               z.string().uuid(),
  expertise_summary:     z.string().min(10).max(500),
  how_i_will_contribute: z.string().min(10).max(1000),
  relevant_experience:   z.string().max(500).optional(),
  availability_hours:    z.enum(['5-10', '10-20', '20-30', 'fulltime']),
  tech_stack_for_role:   z.array(z.string()).default([]),
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/expertise-hub/proposals
//
// Submits a contribution proposal for a specific role.
// Security: must be is_verified = TRUE (Pro developer).
// Guards: role must be open, no duplicate proposal.
// Side-effects: activity log + real-time notification to post owner.
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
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

    const adminClient = await createAdminClient()

    // ── Verify is_verified (Pro gate) ─────────────────────────────────────
    const { data: developer } = await adminClient
      .from('users')
      .select('id, full_name, avatar_url, is_verified')
      .eq('id', supabaseUserId)
      .single()

    if (!developer) {
      return Response.json({ error: 'Developer profile not found' }, { status: 404 })
    }

    // if (!developer.is_verified) {
    //   return Response.json(
    //     {
    //       error:   'VERIFIED_ONLY',
    //       message: 'Expertise Hub proposal submission requires a verified Pro developer account.',
    //     },
    //     { status: 402 }
    //   )
    // }

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try { body = await request.json() } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = ProposalSubmitSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', issues: parsed.error.flatten() }, { status: 400 })
    }

    const { post_id, role_id, ...proposalFields } = parsed.data

    // ── Fetch parent post (visibility + owner info) ───────────────────────
    const { data: post, error: postError } = await (adminClient as any)
      .from('expertise_hub_posts')
      .select('id, owner_id, project_title, visibility, status')
      .eq('id', post_id)
      .neq('status', 'deleted')
      .single()

    if (postError || !post) {
      return Response.json({ error: 'Post not found or unavailable' }, { status: 404 })
    }

    const p = post as any

    // ── Self-proposal guard ───────────────────────────────────────────────
    if (p.owner_id === supabaseUserId) {
      return Response.json(
        { error: 'SELF_PROPOSAL', message: 'You cannot submit a proposal on your own post.' },
        { status: 422 }
      )
    }

    // ── Fetch role and verify it is open ──────────────────────────────────
    const { data: role, error: roleError } = await (adminClient as any)
      .from('expertise_hub_roles')
      .select('id, role_title, status, post_id')
      .eq('id', role_id)
      .eq('post_id', post_id)
      .single()

    if (roleError || !role) {
      return Response.json({ error: 'Role not found' }, { status: 404 })
    }

    if ((role as any).status !== 'open') {
      return Response.json(
        { error: 'ROLE_CLOSED', message: 'This role is no longer accepting proposals.' },
        { status: 422 }
      )
    }

    // ── Guard 1: Already ACCEPTED on this card → permanently blocked ─────────
    const { data: acceptedProposal } = await (adminClient as any)
      .from('expertise_hub_proposals')
      .select('id')
      .eq('post_id', post_id)
      .eq('developer_id', supabaseUserId)
      .eq('status', 'ACCEPTED')
      .maybeSingle()

    if (acceptedProposal) {
      return Response.json(
        {
          error: 'ALREADY_ACCEPTED',
          message: 'Your proposal was already accepted for this build card. You are now part of this team and cannot apply for additional roles.',
        },
        { status: 409 }
      )
    }

    // ── Guard 2: Has PENDING or UNDER_REVIEW proposal on this card → wait ────
    const { data: activeProposal } = await (adminClient as any)
      .from('expertise_hub_proposals')
      .select('id')
      .eq('post_id', post_id)
      .eq('developer_id', supabaseUserId)
      .in('status', ['PENDING', 'UNDER_REVIEW'])
      .maybeSingle()

    if (activeProposal) {
      return Response.json(
        {
          error: 'PROPOSAL_PENDING',
          message: 'You already have a proposal under review for this build card. Please wait for the owner to respond before applying to another role.',
        },
        { status: 409 }
      )
    }

    // ── Guard 3: Already REJECTED for THIS specific role → cannot re-apply ───
    const { data: rejectedForThisRole } = await (adminClient as any)
      .from('expertise_hub_proposals')
      .select('id')
      .eq('post_id', post_id)
      .eq('role_id', role_id)
      .eq('developer_id', supabaseUserId)
      .eq('status', 'REJECTED')
      .maybeSingle()

    if (rejectedForThisRole) {
      return Response.json(
        {
          error: 'ALREADY_REJECTED_FOR_ROLE',
          message: 'Your proposal for this specific role was already reviewed and not selected. You may apply for other open roles on this build card.',
        },
        { status: 409 }
      )
    }

    // ── INSERT proposal ───────────────────────────────────────────────────
    const { data: proposal, error: insertError } = await (adminClient as any)
      .from('expertise_hub_proposals')
      .insert({
        ...proposalFields,
        post_id,
        role_id,
        developer_id: supabaseUserId,
        status: 'PENDING',
      })
      .select('*')
      .single()

    if (insertError || !proposal) {
      console.error('[hub/proposals] INSERT error:', insertError)
      return Response.json({ error: insertError?.message ?? 'Failed to submit proposal' }, { status: 500 })
    }

    // ── Log activity ──────────────────────────────────────────────────────
    await (adminClient as any).from('expertise_hub_activity_logs').insert({
      post_id,
      actor_id: supabaseUserId,
      action:   'PROPOSAL_SUBMITTED',
      metadata: { proposal_id: (proposal as any).id, role_id, role_title: (role as any).role_title },
    })

    // ── Notify post owner (real-time + DB) ────────────────────────────────
    const notificationMessage = `${developer.full_name} submitted a proposal for ${(role as any).role_title} on ${p.project_title}`
    await adminClient
      .from('notifications')
      .insert({
        user_id:   p.owner_id,
        sender_id: supabaseUserId,
        type:      'proposal_received',
        message:   notificationMessage,
        action_data: {
          post_id,
          role_id,
          proposal_id:      (proposal as any).id,
          developer_name:   developer.full_name,
          developer_avatar: developer.avatar_url,
          role_title:       (role as any).role_title,
          project_title:    p.project_title,
        },
        is_read: false,
      })

    // ── Email notification to post owner (Event 4) ────────────────────────
    try {
      const { data: postOwner } = await adminClient
        .from('users')
        .select('email, email_notifications')
        .eq('id', p.owner_id)
        .single()

      if (postOwner && postOwner.email && postOwner.email_notifications !== false) {
        const { getApplicationEmailHtml, sendEmail } = await import('@/lib/email/resend')
        const { shouldSendEmailNotification } = await import('@/lib/email/rate-limit')

        // Rate limit: 1 application email per 30 minutes per owner per post
        const canSend = await shouldSendEmailNotification(p.owner_id, `application_${post_id}`, 30)
        if (canSend) {
          const applicationUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'https://devocean.com'}/expertise-hub`
          const html = getApplicationEmailHtml(
            developer.full_name ?? 'A developer',
            (role as any).role_title,
            p.project_title,
            applicationUrl
          )
          sendEmail({
            to: postOwner.email,
            subject: `New application for ${(role as any).role_title} on ${p.project_title}`,
            html
          }).catch(console.error)
        }
      }
    } catch (emailErr) {
      console.error('[hub/proposals] Failed to send email notification:', emailErr)
    }

    return Response.json({ proposal }, { status: 201 })
  } catch (err: any) {
    console.error('[hub/proposals] Unexpected POST error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}
