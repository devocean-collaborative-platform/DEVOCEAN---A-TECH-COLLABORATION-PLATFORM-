import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { UploadLegalDocumentSchema } from '@/lib/validations/legal.schema'
import { z } from 'zod'
import type { NextRequest } from 'next/server'
import { createWorkspaceNotification } from '@/lib/workspace/notifications'

// ─────────────────────────────────────────────────────────────────────────────
// Validation — PATCH (mark as final)
// ─────────────────────────────────────────────────────────────────────────────

const MarkFinalSchema = z.object({
  document_id: z.string().uuid('document_id must be a valid UUID'),
})

// ─────────────────────────────────────────────────────────────────────────────
// Shared: resolve current user + membership context
// Returns { currentUser, memberRole } or null if not found.
// ─────────────────────────────────────────────────────────────────────────────

interface MemberContext {
  currentUser: {
    id: string
    full_name: string
    avatar_url: string | null
  }
  memberRole: string
}

async function resolveMemberContext(
  clerkId: string,
  workspaceId: string,
): Promise<MemberContext | null> {
  const adminClient = await createAdminClient()

  const { data: currentUser, error: userError } = await adminClient
    .from('users')
    .select('id, full_name, avatar_url')
    .eq('clerk_id', clerkId)
    .single()

  if (userError || !currentUser) return null

  // 1. GOD MODE: Check if the user is the explicit creator/owner in the workspaces table.
  const { data: wsData } = await adminClient
    .from('workspaces')
    .select('created_by')
    .eq('id', workspaceId)
    .maybeSingle()

  if (wsData?.created_by === currentUser.id) {
    return {
      currentUser: {
        id:         currentUser.id,
        full_name:  currentUser.full_name,
        avatar_url: currentUser.avatar_url ?? null,
      },
      memberRole: 'owner',
    }
  }

  // 2. Standard membership check
  const { data: membership, error: memberError } = await adminClient
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', currentUser.id)
    .in('status', ['active', 'joined'])
    .maybeSingle()

  if (memberError || !membership) return null

  return {
    currentUser: {
      id:         currentUser.id,
      full_name:  currentUser.full_name,
      avatar_url: currentUser.avatar_url ?? null,
    },
    memberRole: membership.role as string,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Route context
// ─────────────────────────────────────────────────────────────────────────────

interface RouteContext {
  params: Promise<{ workspaceId: string }>
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/workspaces/[workspaceId]/legal
//
// All active workspace members can view legal documents.
// Returns documents joined with uploader's profile, newest first.
//
// Guard sequence:
//   1. Clerk auth           → 401
//   2. Rate limit           → 429
//   3. Resolve UUID + membership → 403
//   4. SELECT legal_documents  → 500
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { workspaceId } = await context.params

    // ── Auth ─────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Rate limit ───────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, `legal-get:${clerkId}`)
    if (rateLimitResp) return rateLimitResp

    // ── Resolve + membership guard ────────────────────────────────────────
    const ctx = await resolveMemberContext(clerkId, workspaceId)
    if (!ctx) {
      return Response.json(
        { error: 'Forbidden', message: 'You are not an active member of this workspace.' },
        { status: 403 },
      )
    }

    // ── Fetch documents with uploader info ────────────────────────────────
    // Service role for the query so RLS on legal_documents doesn't block members.
    const adminClient = await createAdminClient()

    const { data: documents, error: docsError } = await adminClient
      .from('legal_documents' as never)
      .select(
        `
        id,
        workspace_id,
        uploaded_by,
        document_name,
        document_url,
        document_type,
        description,
        signed_by,
        is_final,
        uploaded_at,
        finalized_at,
        users:uploaded_by (
          id,
          full_name,
          avatar_url,
          username
        )
        `,
      )
      .eq('workspace_id', workspaceId)
      .order('uploaded_at', { ascending: false })

    if (docsError) {
      console.error('[legal/GET] SELECT error:', docsError)
      return Response.json(
        { error: 'Failed to fetch legal documents' },
        { status: 500 },
      )
    }

    return Response.json({ documents: documents ?? [] }, { status: 200 })
  } catch (err) {
    console.error('[legal/GET] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/workspaces/[workspaceId]/legal
//
// Owner-only: Upload a new legal document (URL from UploadThing CDN).
//
// Business rules:
//   - Only the owner can upload.
//   - When terms_locked = TRUE, owners CAN still upload new documents
//     (addendums, evidence). They just cannot delete or replace finalized ones.
//   - legal_document_locked = TRUE (set when workspace = 'completed') fully
//     blocks any further uploads.
//
// Guard sequence:
//   1. Clerk auth                          → 401
//   2. Zod UploadLegalDocumentSchema       → 400
//   3. Rate limit                          → 429
//   4. Resolve UUID + owner guard          → 403
//   5. legal_document_locked check         → 423 (workspace completed — locked)
//   6. INSERT legal_documents              → 500
//   7. System message                      → non-fatal
//   8. Notifications to all active members → non-fatal
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { workspaceId } = await context.params

    // ── Auth ─────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Validate ──────────────────────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = UploadLegalDocumentSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 },
      )
    }

    const { document_name, document_url, document_type, description } = parsed.data

    // ── Rate limit ───────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, `legal-post:${clerkId}`)
    if (rateLimitResp) return rateLimitResp

    // ── Resolve UUID + owner guard ────────────────────────────────────────
    const ctx = await resolveMemberContext(clerkId, workspaceId)

    if (!ctx) {
      return Response.json(
        { error: 'Forbidden', message: 'You are not an active member of this workspace.' },
        { status: 403 },
      )
    }

    if (ctx.memberRole !== 'owner' && ctx.memberRole !== 'admin') {
      return Response.json(
        { error: 'Forbidden', message: 'Only the workspace owner or admins can upload legal documents.' },
        { status: 403 },
      )
    }

    // ── Check workspace legal_document_locked ─────────────────────────────
    // legal_document_locked = TRUE only when workspace_status = 'completed'.
    // terms_locked = TRUE when first non-owner member joined (allows new docs).
    const adminClient = await createAdminClient()

    // `legal_document_locked` and `terms_locked` are columns added in
    // team_collaboration_migration.sql — not present in the generated types.
    // Cast through `unknown` first to suppress the SelectQueryError.
    const { data: wsRaw, error: wsError } = await adminClient
      .from('workspaces')
      .select('name, legal_document_locked, terms_locked')
      .eq('id', workspaceId)
      .single()

    if (wsError || !wsRaw) {
      console.error('[legal/POST] workspace fetch error:', wsError)
      return Response.json(
        { error: 'Workspace not found or inaccessible' },
        { status: 404 },
      )
    }

    const ws = wsRaw as unknown as {
      name: string
      legal_document_locked: boolean
      terms_locked: boolean | null
    }

    // Only block if legal_document_locked is TRUE AND user is NOT an owner/admin.
    // However, since we already restricted to owner/admin above, we only block
    // if we want to prevent even the owner from uploading after completion.
    // The user wants owners/admins to be able to upload for transparency.
    if (ws.legal_document_locked && (ctx.memberRole !== 'owner' && ctx.memberRole !== 'admin')) {
      return Response.json(
        {
          error: 'Locked',
          message: 'Legal documents are locked because the workspace has been completed.',
        },
        { status: 423 },
      )
    }

    // ── INSERT legal_documents ─────────────────────────────────────────────
    const { data: newDoc, error: insertError } = await adminClient
      .from('legal_documents' as never)
      .insert({
        workspace_id:  workspaceId,
        uploaded_by:   ctx.currentUser.id,
        document_name,
        document_url,
        document_type,
        description:   description ?? null,
        signed_by:     [],
        is_final:      true, // Auto-lock for transparency as requested
        finalized_at:  new Date().toISOString(),
      } as never)
      .select('id')
      .single()

    if (insertError || !newDoc) {
      console.error('[legal/POST] INSERT error:', insertError)
      return Response.json(
        { error: insertError?.message ?? 'Failed to upload legal document' },
        { status: 500 },
      )
    }

    const documentId = (newDoc as { id: string }).id

    // ── System message ────────────────────────────────────────────────────
    const { error: sysMsgError } = await adminClient
      .from('messages')
      .insert({
        workspace_id:      workspaceId,
        sender_id:         ctx.currentUser.id,
        content:           `${ctx.currentUser.full_name} uploaded a legal document: ${document_name}`,
        is_encrypted:      false,
        is_system_message: true,
        message_type:      'system',
        is_deleted:        false,
        is_pinned:         false,
      } as never)

    if (sysMsgError) {
      console.warn('[legal/POST] system message INSERT warn:', sysMsgError)
    }

    // ── Notifications to all active members ───────────────────────────────
    const { data: allMembers, error: membersError } = await adminClient
      .from('workspace_members')
      .select('user_id')
      .eq('workspace_id', workspaceId)
      .eq('status', 'active')

    if (membersError) {
      console.warn('[legal/POST] members lookup warn:', membersError)
    }

    // Friendly document type label for notification message
    const docTypeLabels: Record<string, string> = {
      nda:               'NDA',
      equity_agreement:  'Equity Agreement',
      freelance_contract:'Freelance Contract',
      ip_assignment:     'IP Assignment',
      revenue_share:     'Revenue Share Agreement',
      other:             'Legal Document',
    }
    const docTypeLabel = docTypeLabels[document_type] ?? 'Legal Document'

    const notificationPayloads = (allMembers ?? [])
      .filter((m: { user_id: string }) => m.user_id !== ctx.currentUser.id) // skip owner (they uploaded it)
      .map((m: { user_id: string }) => ({
        user_id:        m.user_id,
        type:           'legal_document_uploaded',
        reference_id:   documentId,
        reference_type: 'legal_document',
        message:        `${ctx.currentUser.full_name} uploaded ${docTypeLabel}: ${document_name}`,
        action_data: {
          document_id:    documentId,
          document_name,
          document_type,
          workspace_id:   workspaceId,
          workspace_name: ws.name,
          uploaded_by:    ctx.currentUser.id,
          uploader_name:  ctx.currentUser.full_name,
        },
      }))

    if (notificationPayloads.length > 0) {
      const { error: notifError } = await adminClient
        .from('notifications')
        .insert(notificationPayloads as never)

      if (notifError) {
        console.warn('[legal/POST] notifications INSERT warn:', notifError)
      }
    }

    // Also create a workspace-scoped notification visible in the workspace bell
    await createWorkspaceNotification({
      workspaceId,
      actorId: ctx.currentUser.id,
      type: 'legal_document_uploaded',
      title: `Legal document uploaded: "${document_name}"`,
      body: `${ctx.currentUser.full_name} uploaded ${docTypeLabel}: "${document_name}" for the workspace.`,
      metadata: {
        actor_name:    ctx.currentUser.full_name,
        actor_avatar:  ctx.currentUser.avatar_url ?? null,
        document_id:   documentId,
        document_name,
        document_type,
        workspace_name: ws.name,
      },
      referenceId:   documentId,
      referenceType: 'legal_documents',
    })

    return Response.json({ document_id: documentId }, { status: 200 })
  } catch (err) {
    console.error('[legal/POST] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/workspaces/[workspaceId]/legal
//
// Owner-only: Mark a legal document as final.
// Once is_final = TRUE, it cannot be reverted and cannot be replaced.
//
// Body: { document_id: string (UUID) }
//
// Guard sequence:
//   1. Clerk auth              → 401
//   2. MarkFinalSchema         → 400
//   3. Rate limit              → 429
//   4. Resolve UUID + owner    → 403
//   5. Fetch document          → 404
//   6. Workspace ownership check → 403
//   7. Already-final guard     → 409
//   8. UPDATE is_final = TRUE  → 500
//   9. System message          → non-fatal
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const { workspaceId } = await context.params

    // ── Auth ─────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Validate ──────────────────────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = MarkFinalSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 },
      )
    }

    const { document_id } = parsed.data

    // ── Rate limit ───────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, `legal-patch:${clerkId}`)
    if (rateLimitResp) return rateLimitResp

    // ── Resolve UUID + owner guard ────────────────────────────────────────
    const ctx = await resolveMemberContext(clerkId, workspaceId)

    if (!ctx) {
      return Response.json(
        { error: 'Forbidden', message: 'You are not an active member of this workspace.' },
        { status: 403 },
      )
    }

    if (ctx.memberRole !== 'owner' && ctx.memberRole !== 'admin') {
      return Response.json(
        { error: 'Forbidden', message: 'Only the workspace owner or admins can mark documents as final.' },
        { status: 403 },
      )
    }

    // ── Fetch the document ─────────────────────────────────────────────────
    const adminClient = await createAdminClient()

    const { data: docRow, error: docError } = await adminClient
      .from('legal_documents' as never)
      .select('id, workspace_id, document_name, document_type, is_final, uploaded_by')
      .eq('id', document_id)
      .eq('workspace_id', workspaceId) // scoped to this workspace
      .single()

    if (docError || !docRow) {
      return Response.json(
        { error: 'Not found', message: 'Legal document not found in this workspace.' },
        { status: 404 },
      )
    }

    const doc = docRow as {
      id: string
      workspace_id: string
      document_name: string
      document_type: string
      is_final: boolean
      uploaded_by: string
    }

    // ── Already-final guard ───────────────────────────────────────────────
    if (doc.is_final) {
      return Response.json(
        { error: 'Conflict', message: 'This document has already been marked as final.' },
        { status: 409 },
      )
    }

    // ── UPDATE is_final = TRUE ─────────────────────────────────────────────
    // Optimistic concurrency: only update if is_final is still FALSE.
    const { error: updateError } = await adminClient
      .from('legal_documents' as never)
      .update({
        is_final:     true,
        finalized_at: new Date().toISOString(),
      } as never)
      .eq('id', document_id)
      .eq('workspace_id', workspaceId)
      .eq('is_final', false) // prevent double-finalize race condition

    if (updateError) {
      console.error('[legal/PATCH] UPDATE error:', updateError)
      return Response.json(
        { error: updateError.message ?? 'Failed to mark document as final' },
        { status: 500 },
      )
    }

    // ── System message ────────────────────────────────────────────────────
    const { error: sysMsgError } = await adminClient
      .from('messages')
      .insert({
        workspace_id:      workspaceId,
        sender_id:         ctx.currentUser.id,
        content:           `Legal document "${doc.document_name}" has been marked as final and cannot be modified.`,
        is_encrypted:      false,
        is_system_message: true,
        message_type:      'system',
        is_deleted:        false,
        is_pinned:         false,
      } as never)

    if (sysMsgError) {
      console.warn('[legal/PATCH] system message INSERT warn:', sysMsgError)
    }

    return Response.json({ success: true }, { status: 200 })
  } catch (err) {
    console.error('[legal/PATCH] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
