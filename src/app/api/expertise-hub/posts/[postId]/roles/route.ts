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

const CreateRoleSchema = z.object({
  role_title:        z.string().min(2).max(100),
  key_requirement:   z.string().min(10).max(200),
  full_requirements: z.string().max(1000).optional(),
  sort_order:        z.number().int().default(0),
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/expertise-hub/posts/[postId]/roles
//
// Adds a new role to an existing post — owner only.
// Enforces MAX_ROLES_PER_POST = 8.
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ postId: string }> }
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

    const { postId } = await params
    const adminClient = await createAdminClient()

    // ── Resolve post & verify ownership ───────────────────────────────────
    const { data: post, error: postError } = await (adminClient as any)
      .from('expertise_hub_posts')
      .select('id, owner_id, status')
      .eq('id', postId)
      .neq('status', 'deleted')
      .single()

    if (postError || !post) {
      return Response.json({ error: 'Post not found' }, { status: 404 })
    }
    if ((post as any).owner_id !== supabaseUserId) {
      return Response.json({ error: 'Forbidden — only the post owner can add roles' }, { status: 403 })
    }

    // ── Enforce MAX_ROLES_PER_POST ─────────────────────────────────────────
    const { count } = await (adminClient as any)
      .from('expertise_hub_roles')
      .select('id', { count: 'exact', head: true })
      .eq('post_id', postId)

    if ((count ?? 0) >= 8) {
      return Response.json(
        { error: 'LIMIT_REACHED', message: 'A post can have a maximum of 8 roles.' },
        { status: 422 }
      )
    }

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try { body = await request.json() } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = CreateRoleSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', issues: parsed.error.flatten() }, { status: 400 })
    }

    // ── INSERT role ───────────────────────────────────────────────────────
    const { data: role, error: roleError } = await (adminClient as any)
      .from('expertise_hub_roles')
      .insert({ ...parsed.data, post_id: postId })
      .select('*')
      .single()

    if (roleError || !role) {
      console.error('[hub/posts/[postId]/roles] INSERT role error:', roleError)
      return Response.json({ error: roleError?.message ?? 'Failed to create role' }, { status: 500 })
    }

    // ── Log activity ──────────────────────────────────────────────────────
    await (adminClient as any).from('expertise_hub_activity_logs').insert({
      post_id:  postId,
      actor_id: supabaseUserId,
      action:   'ROLE_OPENED',
      metadata: { role_id: (role as any).id, role_title: parsed.data.role_title },
    })

    return Response.json({ role }, { status: 201 })
  } catch (err: any) {
    console.error('[hub/posts/[postId]/roles] Unexpected error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}
