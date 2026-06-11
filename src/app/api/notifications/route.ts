import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const GetNotificationsSchema = z.object({
  /** Filter to only unread. Default false. */
  unread: z
    .string()
    .optional()
    .transform((v) => v === 'true'),

  /** Offset-based page cursor. Default 0. */
  offset: z
    .string()
    .optional()
    .transform((v) => Math.max(0, Number(v ?? '0')))
    .pipe(z.number().int().nonnegative()),

  /** Max items to return. Hard-capped at 50. Default 20. */
  limit: z
    .string()
    .optional()
    .transform((v) => Math.min(50, Math.max(1, Number(v ?? '20'))))
    .pipe(z.number().int().min(1).max(50)),

  /** Optional type filter — narrow to a specific notification type */
  type: z
    .enum([
      'collab_request', 'collab_accepted', 'collab_rejected', 'collab_cancelled',
      'workspace_message', 'team_message', 'project_liked', 'team_member_joined',
      'team_member_removed', 'ownership_transferred',
      'removal_scheduled', 'review_received',
      'opinion_liked', 'opinion_commented', 'comment_replied',
      'workspace_completed', 'owner_inactive_warning', 'direct_message',
      'new_follower', 'proposal_received', 'proposal_accepted', 'hiring_post_liked',
      'mention', 'team_mention', 'system_alert', 'workspace_reactivated'
    ])
    .optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/notifications
//
// Returns the current user's notifications — paginated via offset/limit.
// Also returns a global unread count (across all pages, not just this page)
// so the bell badge stays accurate regardless of what page you're on.
//
// Query params:
//   unread  — boolean string, filter to unread only
//   offset  — pagination cursor (number of rows to skip)
//   limit   — items per page (1–50, default 20)
//   type    — optional notification type filter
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
    const userId = await getSupabaseUserId(clerkId)
    if (!userId) {
      // New user — Clerk webhook hasn't synced yet. Return empty gracefully.
      return Response.json({ userId: null, notifications: [], unreadCount: 0, pagination: { offset: 0, limit: 20, total: 0, hasMore: false } }, { status: 200 })
    }

    // ── Validate params ───────────────────────────────────────────────────
    const { searchParams } = new URL(request.url)
    const parsed = GetNotificationsSchema.safeParse({
      unread: searchParams.get('unread') ?? undefined,
      offset: searchParams.get('offset') ?? undefined,
      limit:  searchParams.get('limit')  ?? undefined,
      type:   searchParams.get('type')   ?? undefined,
    })

    if (!parsed.success) {
      return Response.json(
        { error: 'Invalid query params', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { unread, offset, limit, type } = parsed.data
    const supabase = await createAdminClient()

    // ── Paginated notifications query ─────────────────────────────────────
    let query = supabase
      .from('notifications')
      .select('*, sender:sender_id(id, full_name, avatar_url, primary_domain, username)', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (unread)  query = query.eq('is_read', false)
    if (type)    query = query.eq('type', type)

    const { data: notifications, error, count } = await query
    const total   = count ?? 0
    const hasMore = offset + limit < total

    // ── Legacy Repair Removed ────────────────────────
    // [STABILITY]: We now use sender_id column for robust hydration.
    // Transition period: Old notifications might lack sender_id, but new ones are guaranteed.

    // ── Global unread count ───────────────────────────────────────────────
    // We need the total unread count across ALL pages (not just this page)
    // so the bell badge is accurate. We run a separate lightweight count query
    // only when we're not already in unread-only mode (in that case, `total`
    // IS the unread count).
    let unreadCount: number

    if (unread) {
      unreadCount = total
    } else {
      const { count: rawUnread } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })   // head:true = COUNT only, no rows
        .eq('user_id', userId)
        .eq('is_read', false)

      unreadCount = rawUnread ?? 0
    }

    return Response.json(
      {
        userId,
        notifications: notifications ?? [],
        unreadCount,
        pagination: {
          offset,
          limit,
          total,
          hasMore,
        },
      },
      { status: 200 }
    )
  } catch (err: any) {
    console.error('[notifications] Unexpected GET error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message, stack: err?.stack }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/notifications
//
// Permanently deletes all notifications for the authenticated user.
// ─────────────────────────────────────────────────────────────────────────────
export async function DELETE(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    const userId = await getSupabaseUserId(clerkId)
    if (!userId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createAdminClient()

    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('user_id', userId)

    if (error) {
      console.error('[notifications] DELETE error:', error)
      return Response.json({ error: error.message }, { status: 500 })
    }

    return Response.json({ 
      ok: true, 
      message: 'All notifications permanently deleted.' 
    }, { status: 200 })
  } catch (err: any) {
    console.error('[notifications] Unexpected DELETE error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

