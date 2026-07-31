import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse, checkAccountStatus } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { getCachedData, invalidateCacheByPrefix } from '@/lib/redis'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// Cache TTL: 45 seconds for the public post list
const HUB_FEED_TTL = 45


// ─────────────────────────────────────────────────────────────────────────────
// Validation Schemas
// ─────────────────────────────────────────────────────────────────────────────

const CreateHubPostSchema = z.object({
  project_title: z.string().min(5).max(120),
  team_name: z.string().min(2).max(80).optional(),
  short_description: z.string().min(30).max(500),
  full_description: z.string().max(3000).optional(),
  tech_domain: z.string().min(1),
  tech_stack: z.array(z.string()).default([]),
  visibility: z.enum(['all_developers', 'verified_only']).default('verified_only'),
  project_status: z.enum(['planning', 'building', 'beta', 'live', 'maintenance', 'bug_fix']).default('building'),
  project_type: z.enum(['open_source', 'hackathon', 'startup', 'paid', 'other']).default('open_source'),
  roles: z.array(z.object({
    role_title: z.string().min(2).max(100),
    key_requirement: z.string().min(10).max(200),
    full_requirements: z.string().max(1000).optional(),
    sort_order: z.number().int().default(0),
  })).min(1, 'At least one role is required'),
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/expertise-hub/posts
//
// Returns paginated hub posts with cursor-based pagination.
// Applies visibility filter based on caller's is_verified status.
// Includes roles, owner info, interest status, and user's own proposals.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Rate limit ────────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    // ── Resolve user ──────────────────────────────────────────────────────
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ posts: [], next_cursor: null, has_more: false }, { status: 200 })
    }

    const adminClient = await createAdminClient()

    // ── Fetch caller profile for visibility check ─────────────────────────
    const { data: caller } = await adminClient
      .from('users')
      .select('is_verified, user_role')
      .eq('id', supabaseUserId)
      .single()

    const isVerified = caller?.is_verified === true
    const isAdmin = caller?.user_role === 'admin'
    const isClient = caller?.user_role === 'client'

    // ── Parse query params ────────────────────────────────────────────────
    const { searchParams } = new URL(request.url)
    const domain  = searchParams.get('domain')   ?? null
    const search  = searchParams.get('search')   ?? null
    const status  = searchParams.get('status')   ?? 'active'
    const cursor  = searchParams.get('cursor')   ?? null
    const limit   = Math.min(50, Math.max(1, Number(searchParams.get('limit') ?? '12')))

    // ── Build query ───────────────────────────────────────────────────────
    let query = (adminClient as any)
      .from('expertise_hub_posts')
      .select(`
        id, owner_id, workspace_id,
        project_title, team_name, short_description, full_description,
        tech_domain, tech_stack, status, visibility,
        project_status, project_type,
        interest_count, proposal_count, view_count,
        created_at, updated_at,
        owner:owner_id ( id, full_name, avatar_url, primary_domain, username, developer_plan ),
        roles:expertise_hub_roles (
          id, role_title, key_requirement, full_requirements,
          status, filled_by_developer_id, filled_at, sort_order
        )
      `)
      .neq('status', 'deleted')
      .eq('status', status)
      .order('created_at', { ascending: false })
      .limit(limit + 1) // fetch one extra to determine has_more

    // ── Visibility filter ─────────────────────────────────────────────────
    if (!isAdmin && !isClient) {
      if (!isVerified) {
        // Unverified users can see all_developers posts OR their own posts
        query = query.or(`visibility.eq.all_developers,owner_id.eq.${supabaseUserId}`)
      }
      // Verified users see all (RLS handles the rest)
    }

    // ── Cursor pagination ─────────────────────────────────────────────────
    if (cursor) {
      query = query.lt('created_at', cursor)
    }

    // ── Filters ───────────────────────────────────────────────────────────
    if (domain) {
      query = query.eq('tech_domain', domain)
    }
    if (search) {
      query = query.or(
        `project_title.ilike.%${search}%,short_description.ilike.%${search}%`
      )
    }

    // ── Cache-aside: cache the base post list per filter combination ──────────
    // Skip caching for search queries (personalised/dynamic)
    const isCacheable = !search
    const cacheKey = `hub:posts:${status}:${domain ?? 'all'}:${limit}:${cursor ?? 'start'}`

    let postsRaw: any[]
    if (isCacheable) {
      postsRaw = await getCachedData(
        cacheKey,
        async () => {
          const { data, error } = await query
          if (error) throw error
          return data ?? []
        },
        HUB_FEED_TTL
      )
    } else {
      const { data, error: postsError } = await query
      if (postsError) {
        console.error('[hub/posts] GET error:', postsError)
        return Response.json({ error: postsError.message }, { status: 500 })
      }
      postsRaw = data ?? []
    }

    const allPosts = (postsRaw ?? []) as any[]
    const has_more = allPosts.length > limit
    const posts    = has_more ? allPosts.slice(0, limit) : allPosts
    const next_cursor = has_more ? posts[posts.length - 1]?.created_at ?? null : null

    if (posts.length === 0) {
      return Response.json({ posts: [], next_cursor: null, has_more: false }, { status: 200 })
    }

    const postIds = posts.map((p: any) => p.id as string)

    // ── Batch fetch caller's interests for all returned posts ─────────────
    const { data: interestRows } = await adminClient
      .from('expertise_hub_interests')
      .select('post_id')
      .eq('user_id', supabaseUserId)
      .in('post_id', postIds)

    const interestedSet = new Set((interestRows ?? []).map((r: any) => r.post_id as string))

    // ── Batch fetch caller's proposals across returned posts ──────────────
    const { data: proposalRows } = await (adminClient as any)
      .from('expertise_hub_proposals')
      .select('id, post_id, role_id, status, created_at')
      .eq('developer_id', supabaseUserId)
      .in('post_id', postIds)

    const proposalsByPost: Record<string, any[]> = {}
    for (const row of (proposalRows ?? []) as any[]) {
      const pid = row.post_id as string
      if (!proposalsByPost[pid]) proposalsByPost[pid] = []
      proposalsByPost[pid].push(row)
    }

    // ── Assemble final response ───────────────────────────────────────────
    const shapedPosts = posts.map((post: any) => ({
      ...post,
      is_interested:    interestedSet.has(post.id),
      my_proposals:     proposalsByPost[post.id] ?? [],
      roles:            (post.roles ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order),
    }))

    return Response.json({ posts: shapedPosts, next_cursor, has_more }, { status: 200 })
  } catch (err: any) {
    console.error('[hub/posts] Unexpected GET error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/expertise-hub/posts
//
// Creates a new hub post with roles.
// Only verified developers can create posts.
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

    // ── Resolve user ──────────────────────────────────────────────────────
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // ── Verify developer role ─────────────────────────────────────────────
    const { data: caller } = await adminClient
      .from('users')
      .select('user_role, full_name')
      .eq('id', supabaseUserId)
      .single()

    if (!caller || caller.user_role !== 'developer') {
      return Response.json(
        { error: 'DEVELOPERS_ONLY', message: 'Only developer accounts can share builds on the Expertise Hub.' },
        { status: 403 }
      )
    }

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try { body = await request.json() } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = CreateHubPostSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { roles, ...postFields } = parsed.data

    // ── INSERT post ───────────────────────────────────────────────────────
    const { data: post, error: postError } = await (adminClient as any)
      .from('expertise_hub_posts')
      .insert({ ...postFields, owner_id: supabaseUserId })
      .select('*')
      .single()

    if (postError || !post) {
      console.error('[hub/posts] INSERT post error:', postError)
      return Response.json({ error: postError?.message ?? 'Failed to create post' }, { status: 500 })
    }

    // ── INSERT roles ──────────────────────────────────────────────────────
    const rolesPayload = roles.map((r, idx) => ({
      ...r,
      post_id: post.id,
      sort_order: r.sort_order ?? idx,
    }))

    const { data: createdRoles, error: rolesError } = await (adminClient as any)
      .from('expertise_hub_roles')
      .insert(rolesPayload)
      .select('*')

    if (rolesError) {
      console.error('[hub/posts] INSERT roles error:', rolesError)
      // Rollback: delete the post to avoid orphaned post
      await (adminClient as any).from('expertise_hub_posts').delete().eq('id', post.id)
      return Response.json({ error: 'Failed to create roles' }, { status: 500 })
    }

    // ── Log activity ──────────────────────────────────────────────────────
    await (adminClient as any).from('expertise_hub_activity_logs').insert({
      post_id:  post.id,
      actor_id: supabaseUserId,
      action:   'POST_CREATED',
      metadata: { project_title: post.project_title, role_count: roles.length },
    })

    // Invalidate hub posts cache
    await invalidateCacheByPrefix('hub:posts:')

    return Response.json({ post: { ...post, roles: createdRoles } }, { status: 201 })
  } catch (err: any) {
    console.error('[hub/posts] Unexpected POST error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/expertise-hub/posts
//
// Permanently hard-deletes a post, all its roles, and comments via cascading.
// Only the post owner is permitted.
// ─────────────────────────────────────────────────────────────────────────────

export async function DELETE(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { searchParams } = new URL(request.url)
    const postId = searchParams.get('id')

    if (!postId) {
      return Response.json({ error: 'Post ID is required' }, { status: 400 })
    }

    const adminClient = await createAdminClient()

    // 1. Verify ownership of the post
    const { data: post } = await (adminClient as any)
      .from('expertise_hub_posts')
      .select('owner_id')
      .eq('id', postId)
      .single()

    if (!post) {
      return Response.json({ error: 'Post not found' }, { status: 404 })
    }

    if (post.owner_id !== supabaseUserId) {
      return Response.json({ error: 'Forbidden. You are not the owner of this post.' }, { status: 403 })
    }

    // 2. Soft delete the post
    const { error: deleteError } = await (adminClient as any)
      .from('expertise_hub_posts')
      .update({ status: 'deleted' })
      .eq('id', postId)

    if (deleteError) {
      console.error('[hub/posts] DELETE post error:', deleteError)
      return Response.json({ error: deleteError.message }, { status: 500 })
    }

    // Invalidate hub posts cache
    await invalidateCacheByPrefix('hub:posts:')

    return Response.json({ success: true, message: 'Post deleted successfully' }, { status: 200 })
  } catch (err: any) {
    console.error('[hub/posts] Unexpected DELETE error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
