import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse, checkAccountStatus } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import type { NextRequest } from 'next/server'

export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/expertise-hub/posts/[postId]/interest
//
// Toggle interest (like / unlike) on a hub post.
// Uses upsert-then-delete pattern:
//   - If interest doesn't exist → INSERT (like)
//   - If interest exists        → DELETE (unlike)
//
// Returns: { interested: boolean, count: number }
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(
  _request: NextRequest,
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

    // ── Verify post exists and is not deleted ─────────────────────────────
    const { data: post } = await (adminClient as any)
      .from('expertise_hub_posts')
      .select('id, interest_count')
      .eq('id', postId)
      .neq('status', 'deleted')
      .single()

    if (!post) {
      return Response.json({ error: 'Post not found' }, { status: 404 })
    }

    // ── Check if interest already exists ──────────────────────────────────
    const { data: existing } = await adminClient
      .from('expertise_hub_interests')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', supabaseUserId)
      .maybeSingle()

    let interested: boolean

    if (existing) {
      // ── UNLIKE: delete the interest ────────────────────────────────────
      const { error: deleteError } = await adminClient
        .from('expertise_hub_interests')
        .delete()
        .eq('id', existing.id)

      if (deleteError) {
        console.error('[hub/interest] DELETE error:', deleteError)
        return Response.json({ error: deleteError.message }, { status: 500 })
      }
      interested = false
    } else {
      // ── LIKE: insert the interest ──────────────────────────────────────
      const { error: insertError } = await adminClient
        .from('expertise_hub_interests')
        .insert({ post_id: postId, user_id: supabaseUserId })

      if (insertError) {
        console.error('[hub/interest] INSERT error:', insertError)
        return Response.json({ error: insertError.message }, { status: 500 })
      }
      interested = true
    }

    // ── Return updated interest count (trigger maintains it, re-fetch) ────
    const { data: updated } = await (adminClient as any)
      .from('expertise_hub_posts')
      .select('interest_count')
      .eq('id', postId)
      .single()

    return Response.json(
      {
        interested,
        count: (updated as any)?.interest_count ?? (post as any).interest_count,
      },
      { status: 200 }
    )
  } catch (err: any) {
    console.error('[hub/interest] Unexpected error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}
