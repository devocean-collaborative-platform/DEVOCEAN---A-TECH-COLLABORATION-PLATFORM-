import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const MarkReadSchema = z
  .object({
    /**
     * Specific notification UUIDs to mark as read.
     * Pass an empty array (or omit) to mark ALL unread as read.
     */
    ids: z.array(z.string().uuid()).max(100).optional(),

    /**
     * Convenience shorthand — set true to mark ALL unread notifications read.
     * Takes priority over `ids` if both are provided.
     */
    all: z.boolean().optional(),
  })
  .refine(
    (data) => data.all === true || (data.ids !== undefined && data.ids.length > 0) || data.ids === undefined,
    {
      message: 'Provide either `all: true` or a non-empty `ids` array, or omit both to mark all read.',
    }
  )

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/notifications/mark-read
//
// Marks one, several, or all of the authenticated user's notifications as read.
//
// Body variants:
//   {}                          → mark ALL unread as read
//   { all: true }               → mark ALL unread as read (explicit)
//   { ids: ["uuid1","uuid2"] }  → mark specific notifications as read
//
// Ownership is always enforced via `.eq('user_id', userId)` — a user
// cannot mark another user's notifications as read even if they know the IDs.
//
// Response:
//   { ok: true, updated: number, unreadCount: number }
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Rate limit ────────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    // ── Resolve user ──────────────────────────────────────────────────────
    const userId = await getSupabaseUserId(clerkId)
    if (!userId) return Response.json({ error: 'User not found' }, { status: 404 })

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown = {}
    try {
      body = await request.json()
    } catch {
      // Empty / missing body is valid — treat as mark-all
    }

    const parsed = MarkReadSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { ids, all } = parsed.data
    const markAll = all === true || (ids === undefined || ids.length === 0)

    const supabase = await createAdminClient()
    const now = new Date().toISOString()

    // ── Build update query ────────────────────────────────────────────────
    // Always scope to user_id + is_read=false to only touch unread rows.
    // This makes the operation idempotent — calling twice is safe.
    let updateQuery = supabase
      .from('notifications')
      .update({ is_read: true, read_at: now })
      .eq('user_id', userId)
      .eq('is_read', false)     // only update rows that are actually unread
      .select('id')             // return updated ids for precise count

    if (!markAll && ids && ids.length > 0) {
      updateQuery = updateQuery.in('id', ids)
    }

    const { data: updated, error: updateError } = await updateQuery

    if (updateError) {
      console.error('[mark-read] UPDATE error:', updateError)
      return Response.json({ error: updateError.message }, { status: 500 })
    }

    const updatedCount = updated?.length ?? 0

    // ── Return current unread count (for badge sync) ──────────────────────
    const { count: rawUnread } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('is_read', false)

    const unreadCount = rawUnread ?? 0

    return Response.json(
      {
        ok:          true,
        updated:     updatedCount,
        unreadCount,
        // Echo back which IDs were targeted (helps client reconcile optimistic state)
        markedIds:   markAll ? 'all' : (ids ?? []),
      },
      { status: 200 }
    )
  } catch (err) {
    console.error('[mark-read] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

