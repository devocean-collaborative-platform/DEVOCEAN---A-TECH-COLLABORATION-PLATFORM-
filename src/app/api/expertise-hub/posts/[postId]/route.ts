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

const UpdateHubPostSchema = z.object({
  project_title:     z.string().min(5).max(120).optional(),
  team_name:         z.string().min(2).max(80).optional().nullable(),
  short_description: z.string().min(30).max(500).optional(),
  full_description:  z.string().max(3000).optional().nullable(),
  tech_domain:       z.string().min(1).optional(),
  tech_stack:        z.array(z.string()).optional(),
  // Only pause or complete — cannot transition to 'active' via this route
  status:            z.enum(['active', 'paused', 'completed']).optional(),
  visibility:        z.enum(['all_developers', 'verified_only']).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

async function resolvePost(adminClient: any, postId: string, supabaseUserId: string) {
  const { data: post, error } = await (adminClient as any)
    .from('expertise_hub_posts')
    .select('id, owner_id, status')
    .eq('id', postId)
    .neq('status', 'deleted')
    .single()

  if (error || !post) return { post: null, isOwner: false }
  const isOwner = (post as any).owner_id === supabaseUserId
  return { post, isOwner }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/expertise-hub/posts/[postId]
//
// Returns full post details including roles and proposals summary.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { postId } = await params
    const adminClient = await createAdminClient()

    // ── Fetch caller visibility rights ─────────────────────────────────────
    const { data: caller } = await adminClient
      .from('users')
      .select('is_verified, user_role')
      .eq('id', supabaseUserId)
      .single()

    const isAdmin = caller?.user_role === 'admin'

    const { data: post, error } = await (adminClient as any)
      .from('expertise_hub_posts')
      .select(`
        *,
        owner:owner_id ( id, full_name, avatar_url, primary_domain, username ),
        roles:expertise_hub_roles (
          id, role_title, key_requirement, full_requirements,
          status, filled_by_developer_id, filled_at, sort_order, created_at
        )
      `)
      .eq('id', postId)
      .neq('status', 'deleted')
      .single()

    if (error || !post) {
      return Response.json({ error: 'Post not found' }, { status: 404 })
    }

    const p = post as any
    const isOwner = p.owner_id === supabaseUserId

    // ── Visibility guard ──────────────────────────────────────────────────
    if (
      !isOwner &&
      !isAdmin &&
      p.visibility === 'verified_only' &&
      !caller?.is_verified
    ) {
      return Response.json(
        { error: 'VERIFIED_ONLY', message: 'This post is only visible to verified Pro developers.' },
        { status: 403 }
      )
    }

    // ── Increment view count (fire-and-forget) ────────────────────────────
    ;(adminClient as any)
      .from('expertise_hub_posts')
      .update({ view_count: (p.view_count ?? 0) + 1 })
      .eq('id', postId)
      .then()

    // ── Fetch interest status ─────────────────────────────────────────────
    const { data: interest } = await adminClient
      .from('expertise_hub_interests')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', supabaseUserId)
      .maybeSingle()

    return Response.json({
      post: {
        ...p,
        roles:         (p.roles ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order),
        is_interested: !!interest,
        is_owner:      isOwner,
      }
    }, { status: 200 })
  } catch (err: any) {
    console.error('[hub/posts/[postId]] GET error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/expertise-hub/posts/[postId]
//
// Updates a post — owner only. Cannot change owner_id or created_at.
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const accountCheck = await checkAccountStatus(clerkId)
    if (accountCheck) return accountCheck

    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { postId } = await params
    const adminClient = await createAdminClient()

    const { post, isOwner } = await resolvePost(adminClient, postId, supabaseUserId)
    if (!post) return Response.json({ error: 'Post not found' }, { status: 404 })
    if (!isOwner) return Response.json({ error: 'Forbidden — only the post owner can update this post' }, { status: 403 })

    let body: unknown
    try { body = await request.json() } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = UpdateHubPostSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', issues: parsed.error.flatten() }, { status: 400 })
    }

    const { data: updated, error: updateError } = await (adminClient as any)
      .from('expertise_hub_posts')
      .update({ ...parsed.data, updated_at: new Date().toISOString() })
      .eq('id', postId)
      .select('*')
      .single()

    if (updateError) {
      console.error('[hub/posts/[postId]] PATCH error:', updateError)
      return Response.json({ error: updateError.message }, { status: 500 })
    }

    await (adminClient as any).from('expertise_hub_activity_logs').insert({
      post_id:  postId,
      actor_id: supabaseUserId,
      action:   'POST_UPDATED',
      metadata: { updated_fields: Object.keys(parsed.data) },
    })

    return Response.json({ post: updated }, { status: 200 })
  } catch (err: any) {
    console.error('[hub/posts/[postId]] PATCH error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/expertise-hub/posts/[postId]
//
// Soft delete — sets status = 'deleted'. Does NOT delete the row.
// ─────────────────────────────────────────────────────────────────────────────

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const accountCheck = await checkAccountStatus(clerkId)
    if (accountCheck) return accountCheck

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { postId } = await params
    const adminClient = await createAdminClient()

    const { post, isOwner } = await resolvePost(adminClient, postId, supabaseUserId)
    if (!post) return Response.json({ error: 'Post not found' }, { status: 404 })
    if (!isOwner) return Response.json({ error: 'Forbidden — only the post owner can delete this post' }, { status: 403 })

    const { error: deleteError } = await (adminClient as any)
      .from('expertise_hub_posts')
      .update({ status: 'deleted', updated_at: new Date().toISOString() })
      .eq('id', postId)

    if (deleteError) {
      return Response.json({ error: deleteError.message }, { status: 500 })
    }

    await (adminClient as any).from('expertise_hub_activity_logs').insert({
      post_id:  postId,
      actor_id: supabaseUserId,
      action:   'POST_DELETED',
    })

    return Response.json({ success: true, message: 'Post has been removed from the Hub.' }, { status: 200 })
  } catch (err: any) {
    console.error('[hub/posts/[postId]] DELETE error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}
