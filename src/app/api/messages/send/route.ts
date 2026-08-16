import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse, checkAccountStatus } from '@/lib/auth'
import { checkRateLimit, messageRatelimit } from '@/lib/rate-limit'
import { SendMessageSchema } from '@/lib/validations/message.schema'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/messages/send
//
// Saves a pre-encrypted message to a workspace chat.
// Content must arrive as Base64 AES-256-GCM ciphertext — the client runs
// encryptForWorkspace() before calling this endpoint.
//
// Database triggers that fire automatically on INSERT to messages:
//   fn_workspace_message_count → workspaces.message_count++, .last_message_at = NOW()
//   fn_workspace_file_count    → workspaces.file_count++ (when message_type = 'file')
//
// Database triggers that fire on INSERT to shared_links:
//   fn_workspace_link_count    → workspaces.link_count++
//
// Guard sequence:
//   1. Clerk auth                      → 401
//   2. Account status check            → 403 (suspended/banned check)
//   3. Zod SendMessageSchema validate  → 400
//   4. Per-workspace rate limit        → 429 (messageRatelimit)
//   5. Resolve Supabase UUID           → 404
//   6. Verify active membership        → 403
//   7. Validate reply_to_id (optional) → 400
//   8. INSERT message                  → 500
//   9. INSERT shared_links (if link)   → non-fatal warn
//  10. INSERT mention notifications    → non-fatal warn (per mention)
//  11. Return 200 { message_id, created_at }
//
// All writes that need to bypass RLS (notifications) use adminClient.
// ─────────────────────────────────────────────────────────────────────────────

// ─── URL classification ───────────────────────────────────────────────────────
// The client sends link_url explicitly (content is ciphertext — can't scan it).
// We classify the URL server-side to fill link_type automatically when omitted.

type LinkType =
  | 'github_pr'
  | 'github_repo'
  | 'github'
  | 'figma'
  | 'zoom'
  | 'meet'
  | 'teams'
  | 'whereby'
  | 'loom'
  | 'vercel'
  | 'youtube'
  | 'video_call'
  | 'jira'
  | 'docs'
  | 'file'
  | 'meeting'
  | 'other'
  | 'generic'

const LINK_PATTERNS: ReadonlyArray<{ type: LinkType; pattern: RegExp }> = [
  { type: 'github_pr',   pattern: /https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+/i },
  { type: 'github_repo', pattern: /https:\/\/github\.com\/[^/\s]+\/[^/\s]+(?!\/pull\/)/i },
  { type: 'github',      pattern: /https:\/\/github\.com/i },
  { type: 'figma',       pattern: /https:\/\/(?:[\w-]+\.)?figma\.com\/[^\s]{1,500}/i },
  { type: 'zoom',        pattern: /https:\/\/[\w-]*\.?zoom\.us\/[^\s]+/i },
  { type: 'meet',        pattern: /https:\/\/meet\.google\.com\/[^\s]+/i },
  { type: 'teams',       pattern: /https:\/\/teams\.microsoft\.com\/[^\s]+/i },
  { type: 'whereby',     pattern: /https:\/\/(app\.)?whereby\.com\/[^\s]+/i },
  { type: 'loom',        pattern: /https:\/\/(www\.)?loom\.com\/share\/[^\s]+/i },
  { type: 'vercel',      pattern: /https:\/\/[a-z0-9][\w-]*\.vercel\.app(?:\/[^\s]*)?/i },
  { type: 'youtube',     pattern: /(youtube\.com|youtu\.be)/i },
  { type: 'jira',        pattern: /\.atlassian\.net\/browse\//i },
  { type: 'docs',        pattern: /(docs\.google\.com|notion\.so|confluence)/i },
]

function classifyUrl(url: string): LinkType {
  if (url.length > 2048) return 'generic'
  for (const { type, pattern } of LINK_PATTERNS) {
    if (pattern.test(url)) return type
  }
  return 'generic'
}

// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: Auth + validate
    // ═══════════════════════════════════════════════════════════════════════

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // Enforce account security verification for ban/suspension
    const accountStatusResponse = await checkAccountStatus(clerkId)
    if (accountStatusResponse) return accountStatusResponse

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const result = SendMessageSchema.safeParse(body)
    if (!result.success) {
      return Response.json(
        { error: 'Validation failed', details: result.error.flatten() },
        { status: 400 },
      )
    }

    const {
      workspace_id,
      content,
      message_type,
      attachment_url,
      attachment_name,
      attachment_size,
      attachment_mime_type,
      link_type: clientLinkType,
      link_url,
      reply_to_id,
      mention_user_ids,
    } = result.data

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1b: Per-workspace rate limit — 60 messages / 60 s per user
    // Key is clerkId:workspace_id so limits are independent per workspace.
    // ═══════════════════════════════════════════════════════════════════════

    const rateLimitResp = await checkRateLimit(messageRatelimit, `${clerkId}:${workspace_id}`)
    if (rateLimitResp) return rateLimitResp

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: Resolve Supabase UUID + fetch sender name for notifications
    // ═══════════════════════════════════════════════════════════════════════

    // Single admin client for the entire handler — avoid creating multiple instances
    const supabase = await createClient()
    const adminClient = await createAdminClient()

    const { data: currentUser, error: currentUserError } = await adminClient
      .from('users')
      .select('id, full_name, avatar_url')
      .eq('clerk_id', clerkId)
      .single()

    if (currentUserError || !currentUser) {
      return Response.json(
        { error: 'User not found', message: 'Your profile could not be resolved.' },
        { status: 404 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Verify active workspace membership
    // Explicit check before INSERT so we return a clear 403 instead of
    // the cryptic Postgres RLS 42501 error.
    // ═══════════════════════════════════════════════════════════════════════
    
    // 1. GOD MODE: Check if the user is the explicit creator/owner in the workspaces table.
    const { data: wsData } = await adminClient
      .from('workspaces')
      .select('created_by')
      .eq('id', workspace_id)
      .maybeSingle()

    let isAuthorized = wsData?.created_by === currentUser.id
    let membershipRole = isAuthorized ? 'owner' : null

    // 2. Standard membership check if not the creator
    if (!isAuthorized) {
      const { data: membership, error: memberError } = await adminClient
        .from('workspace_members')
        .select('id, role, status')
        .eq('workspace_id', workspace_id)
        .eq('user_id', currentUser.id)
        .eq('status', 'active')   // SECURITY FIX: 'joined' (pending) users must NOT post — active members only
        .maybeSingle()

      if (memberError) {
        console.error('[messages/send] membership check error:', memberError)
        return Response.json(
          { error: 'Failed to verify workspace membership' },
          { status: 500 },
        )
      }
      
      if (membership) {
        isAuthorized = true
        membershipRole = membership.role
      }
    }

    if (!isAuthorized) {
      return Response.json(
        {
          error: 'Forbidden',
          message: 'You are not an active member of this workspace.',
        },
        { status: 403 },
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3b: Validate reply_to_id belongs to this workspace (if provided)
    // ═══════════════════════════════════════════════════════════════════════

    if (reply_to_id) {
      const { data: parentMsg, error: parentError } = await supabase
        .from('messages')
        .select('id')
        .eq('id', reply_to_id)
        .eq('workspace_id', workspace_id)
        .eq('is_deleted', false)
        .maybeSingle()

      if (parentError) {
        console.error('[messages/send] reply_to check error:', parentError)
      }

      if (!parentMsg) {
        return Response.json(
          {
            error: 'Bad request',
            message: 'reply_to_id does not reference a valid message in this workspace.',
          },
          { status: 400 },
        )
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: Resolve link_type
    // Client may pass it explicitly; otherwise classify from URL.
    // We also normalize to 'generic' for any type the DB constraint doesn't
    // know about yet, so inserts never crash on check constraint violations.
    // ═══════════════════════════════════════════════════════════════════════

    // All values accepted by the messages_link_type_check DB constraint
    const DB_SAFE_TYPES = new Set<string>([
      'github_pr', 'github_repo', 'github',
      'figma',
      'zoom', 'meet', 'teams', 'whereby',
      'loom', 'vercel',
      'youtube', 'video_call',
      'jira', 'docs', 'file',
      'meeting', 'other', 'generic',
    ])

    const rawResolvedType: LinkType | null =
      link_url
        ? (clientLinkType as LinkType | undefined) ?? classifyUrl(link_url)
        : null

    // Normalize: if DB doesn't know this type yet, fall back to 'generic'
    const resolvedLinkType: LinkType | null =
      rawResolvedType === null
        ? null
        : DB_SAFE_TYPES.has(rawResolvedType)
          ? rawResolvedType
          : 'generic'

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: INSERT message
    //
    // - content MUST be Base64 AES-256-GCM ciphertext (is_encrypted = TRUE)
    // - message_type, attachment_*, mention_user_ids added by team migration
    //   → not in generated types → cast insert payload as never
    // - DB triggers fire automatically:
    //     fn_workspace_message_count → message_count++, last_message_at
    //     fn_workspace_file_count    → file_count++ (on message_type='file')
    // ═══════════════════════════════════════════════════════════════════════

    const messagePayload = {
      id:                   result.data.id ?? undefined,
      workspace_id,
      sender_id:            currentUser.id,
      content,                                   // pre-encrypted Base64 ciphertext
      is_encrypted:         true,
      is_deleted:           false,
      is_pinned:            false,
      is_system_message:    false,
      message_type:         message_type ?? 'text',
      attachment_url:       attachment_url ?? null,
      attachment_name:      attachment_name ?? null,
      attachment_size:      attachment_size ?? null,
      attachment_mime_type: attachment_mime_type ?? null,
      link_type:            resolvedLinkType,
      link_url:             link_url ?? null,
      reply_to_id:          reply_to_id ?? null,
      mention_user_ids:     mention_user_ids?.length ? mention_user_ids : null,
    }

    const { data: newMessage, error: msgError } = await adminClient
      .from('messages')
      .insert(messagePayload as never)
      .select('id, workspace_id, sender_id, created_at')
      .single()

    if (msgError || !newMessage) {
      console.error('[messages/send] INSERT error:', msgError)
      return Response.json(
        { error: msgError?.message ?? 'Failed to send message' },
        { status: 500 },
      )
    }

    const messageId  = (newMessage as { id: string }).id
    const createdAt  = (newMessage as { created_at: string }).created_at

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 6: INSERT shared_links (if link_url was provided)
    //
    // Non-fatal: a failed shared_links insert does NOT roll back the message.
    // DB trigger fn_workspace_link_count fires → workspaces.link_count++
    // ═══════════════════════════════════════════════════════════════════════

// Utility to prevent SSRF
function isSafeUrl(urlStr: string): boolean {
  try {
    const url = new URL(urlStr)
    if (!['http:', 'https:'].includes(url.protocol)) return false
    const hostname = url.hostname.toLowerCase()
    const blocked = ['localhost', '127.', '10.', '192.168.', '172.16.', '169.254.', '::1', '[::1]', '0.0.0.0']
    return !blocked.some(b => hostname.startsWith(b) || hostname === b)
  } catch { 
    return false 
  }
}

    if (link_url) {
      let ogTitle = null
      let ogImage = null
      let ogDescription = result.data.description ?? null
      
      try {
        if (isSafeUrl(link_url)) {
          const ogRes = await fetch(link_url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DEVOCEANBot/1.0)' },
            signal: AbortSignal.timeout(2000)
          })
          
          if (ogRes.ok) {
            const html = await ogRes.text()
            const getMetaTag = (property: string, metaName = 'property') => {
              const regex = new RegExp(`<meta[^>]*${metaName}=["']${property}["'][^>]*content=["']([^"']+)["'][^>]*>`, 'i')
              const match = html.match(regex)
              if (match) return match[1]
              const regexReverse = new RegExp(`<meta[^>]*content=["']([^"']+)["'][^>]*${metaName}=["']${property}["'][^>]*>`, 'i')
              const matchReverse = html.match(regexReverse)
              return matchReverse ? matchReverse[1] : null
            }
            ogTitle = getMetaTag('og:title') || html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || null
            ogImage = getMetaTag('og:image') || null
            if (!ogDescription) {
              ogDescription = getMetaTag('og:description') || getMetaTag('description', 'name') || null
            }
          }
        }
      } catch (e) {
        console.warn('[messages/send] Failed to fetch OG metadata for link:', e)
      }

      const { error: linkError } = await adminClient
        .from('shared_links')
        .insert({
          workspace_id,
          shared_by:  currentUser.id,
          message_id: messageId,
          url:        link_url,
          link_type:  resolvedLinkType ?? 'generic',
          title:      ogTitle,
          favicon_url: ogImage,
          description: ogDescription,
        } as never)

      if (linkError) {
        console.warn('[messages/send] shared_links INSERT warn:', linkError)
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 7: Insert mention notifications (service role — bypasses RLS)
    //
    // For each mentioned_user_id:
    //   1. Verify they are an active workspace member (skip silently if not)
    //   2. INSERT notification type='team_mention'
    //
    // All non-fatal: notification failures must NOT prevent message delivery.
    // ═══════════════════════════════════════════════════════════════════════

    if (mention_user_ids && mention_user_ids.length > 0) {
      // Fetch workspace name for notification message
      const { data: wsRow } = await supabase
        .from('workspaces')
        .select('name')
        .eq('id', workspace_id)
        .single()

      const workspaceName = wsRow?.name ?? 'your workspace'

      // Fetch all active member IDs in one query for O(1) lookup
      const { data: activeMembers, error: membersError } = await supabase
        .from('workspace_members')
        .select('user_id')
        .eq('workspace_id', workspace_id)
        .eq('status', 'active')

      if (membersError) {
        console.warn('[messages/send] members lookup warn:', membersError)
      }

      const activeMemberIds = new Set(
        (activeMembers ?? []).map((m: { user_id: string }) => m.user_id),
      )

      // Build notification rows — only for active members (exclude self)
      const mentionPayloads = mention_user_ids
        .filter(
          (uid) =>
            uid !== currentUser.id &&       // don't notify self
            activeMemberIds.has(uid),        // only active workspace members
        )
        .map((uid) => ({
          user_id:        uid,
          type:           'team_mention',
          reference_id:   messageId,
          reference_type: 'message',
          message:        `${currentUser.full_name} mentioned you in ${workspaceName}`,
          action_data: {
            sender_id:    currentUser.id,
            sender_name:  currentUser.full_name,
            sender_avatar: currentUser.avatar_url,
            workspace_id,
            workspace_name: workspaceName,
            // Content is encrypted — we cannot provide a plaintext preview
            message_preview: '[encrypted — cannot preview]',
          },
        }))

      if (mentionPayloads.length > 0) {
        // Reuse the adminClient created at the top of the handler
        const { error: mentionNotifError } = await adminClient
          .from('notifications')
          .insert(mentionPayloads as never)

        if (mentionNotifError) {
          // Non-fatal — message was delivered; notification is best-effort
          console.warn('[messages/send] mention notifications INSERT warn:', mentionNotifError)
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 8: Return success
    // ═══════════════════════════════════════════════════════════════════════

    return Response.json(
      {
        message_id: messageId,
        created_at: createdAt,
      },
      { status: 200 },
    )
  } catch (err) {
    console.error('[messages/send] Unexpected error:', err)
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 },
    )
  }
}

