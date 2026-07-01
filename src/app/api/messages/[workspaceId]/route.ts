import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const MAX_LIMIT     = 100
const DEFAULT_LIMIT = 50

// ─────────────────────────────────────────────────────────────────────────────
// Route params type
// ─────────────────────────────────────────────────────────────────────────────

type Params = { params: Promise<{ workspaceId: string }> }

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/messages/[workspaceId]
//
// Returns paginated message history for a workspace.
// Messages are returned in chronological order (oldest → newest) with an
// optional `before` cursor (message UUID) for infinite-scroll pagination.
//
// Query params:
//   limit   — number of messages per page (default 50, max 100)
//   before  — message UUID cursor: return messages OLDER than this ID
//              (used for "load earlier messages" infinite scroll)
//
// Response:
//   {
//     messages: Array<{
//       id, workspace_id, sender_id, content,   ← content = Base64 ciphertext
//       is_encrypted, reply_to_id, link_type,
//       link_url, is_pinned, is_deleted,
//       created_at,
//       users: { id, full_name, username, avatar_url, primary_domain }
//       reply_to?: { id, content, created_at, users: { ... } }
//     }>
//     pagination: { limit, has_more, next_cursor }
//   }
//
// Security:
//   - Clerk JWT verified (middleware)
//   - Supabase RLS policy on `messages` table enforces workspace_member check
//   - Explicit membership guard returns 403 with a clear error
//   - `is_deleted = false` filter hides soft-deleted messages
//
// NOTE ON ENCRYPTION:
//   This route intentionally returns raw ciphertext (Base64 AES-256-GCM).
//   Decryption happens client-side using `decryptForWorkspace()` from
//   lib/encryption/index.ts. The server never sees plaintext.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params

    if (!workspaceId) {
      return Response.json({ error: 'workspaceId is required' }, { status: 400 })
    }

    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Resolve Supabase user ─────────────────────────────────────────────
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // ── Parse query params ────────────────────────────────────────────────
    const { searchParams } = new URL(request.url)
    const limit  = Math.min(MAX_LIMIT, Math.max(1, Number(searchParams.get('limit') ?? DEFAULT_LIMIT)))
    const before = searchParams.get('before') ?? null  // UUID cursor

    const supabase = await createClient()

    // ── Verify active workspace membership ────────────────────────────────
    const adminClient = await createAdminClient()
    
    // 1. GOD MODE: Check if the user is the explicit creator/owner in the workspaces table.
    const { data: wsData } = await adminClient
      .from('workspaces')
      .select('created_by')
      .eq('id', workspaceId)
      .maybeSingle()

    let isAuthorized = wsData?.created_by === supabaseUserId

    // 2. Standard membership check if not the creator
    if (!isAuthorized) {
      const { data: membership, error: memberError } = await adminClient
        .from('workspace_members')
        .select('id, role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', supabaseUserId)
        .in('status', ['active', 'joined'])
        .maybeSingle()

      if (memberError) {
        console.error('[messages/[id]] membership error:', memberError)
        return Response.json({ error: 'Failed to verify workspace membership' }, { status: 500 })
      }
      
      if (membership) {
        isAuthorized = true
      }
    }

    if (!isAuthorized) {
      return Response.json(
        { error: 'Forbidden', message: 'You are not an active member of this workspace.' },
        { status: 403 }
      )
    }

    // ── Build the paginated query ─────────────────────────────────────────
    // Fetch limit + 1 rows to detect whether there are more pages.
    // We use a `before` cursor (created_at of the cursor message) to paginate
    // without skipping rows when new messages arrive.
    let cursorTimestamp: string | null = null

    if (before) {
      // Resolve cursor message's created_at — use adminClient so RLS doesn't block
      const { data: cursorMsg } = await adminClient
        .from('messages')
        .select('created_at')
        .eq('id', before)
        .eq('workspace_id', workspaceId)
        .maybeSingle()

      cursorTimestamp = cursorMsg?.created_at ?? null
    }

    // ── Main query ────────────────────────────────────────────────────────
    // Use adminClient so the users join resolves for ex-members (RLS on users
    // table would block the regular client from reading non-member user rows).
    let query = adminClient
      .from('messages')
      .select(
        `
        id,
        workspace_id,
        sender_id,
        content,
        is_encrypted,
        reply_to_id,
        link_type,
        link_url,
        is_pinned,
        is_deleted,
        message_type,
        attachment_url,
        attachment_name,
        attachment_size,
        attachment_mime_type,
        created_at,
        users:sender_id (
          id,
          full_name,
          username,
          avatar_url,
          primary_domain
        ),
        reply_to:reply_to_id (
          id,
          content,
          is_encrypted,
          created_at,
          users:sender_id (
            id,
            full_name,
            username,
            avatar_url
          )
        )
        `,
        { count: 'exact' }
      )
      .eq('workspace_id', workspaceId)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false })   // newest first so cursor works naturally
      .limit(limit + 1)                             // fetch +1 to detect next page

    // Apply cursor if provided
    if (cursorTimestamp) {
      query = query.lt('created_at', cursorTimestamp)
    }

    const { data: rawMessages, error: msgError } = await query

    if (msgError) {
      console.error('[messages/[id]] GET error:', msgError)
      return Response.json({ error: msgError.message }, { status: 500 })
    }

    // ── Detect if there are more pages ────────────────────────────────────
    const has_more = (rawMessages?.length ?? 0) > limit
    const messages = (rawMessages ?? []).slice(0, limit)

    // Reverse to chronological order (oldest first) for the chat UI
    messages.reverse()

    // ── Next cursor = oldest message's id in this batch ───────────────────
    const next_cursor = has_more && messages.length > 0
      ? messages[0].id   // the oldest message in the returned batch
      : null

    // ── Return ciphertext array ───────────────────────────────────────────
    // `content` fields are Base64 AES-256-GCM ciphertext.
    // The client decrypts using decryptForWorkspace(message.content, workspaceId).
    return Response.json(
      {
        messages,
        pagination: {
          limit,
          has_more,
          next_cursor,
        },
      },
      { status: 200 }
    )
  } catch (err) {
    console.error('[messages/[id]] Unexpected GET error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
