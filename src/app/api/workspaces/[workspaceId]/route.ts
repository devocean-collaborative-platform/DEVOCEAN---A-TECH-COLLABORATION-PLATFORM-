import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'
import type { Workspace } from '@/types/workspace.types'
import { DeleteObjectsCommand } from '@aws-sdk/client-s3'
import { getS3Client, BUCKET_NAME, PUBLIC_URL } from '@/utils/s3'

// ─────────────────────────────────────────────────────────────────────────────
// Validation Schema
// ─────────────────────────────────────────────────────────────────────────────

const UpdateWorkspaceSchema = z
  .object({
    name: z.string().min(3).max(80).optional(),
    description: z.string().max(2000).nullable().optional(),
    compensation_terms: z.string().max(2000).nullable().optional(),
    tech_domain: z.string().min(1).max(50).optional(),
    project_type: z.enum(['personal', 'open_source', 'startup_equity', 'freelance', 'hackathon', 'learning', 'client', 'client_project', 'college', 'startup']).optional(),
    workspace_status: z
      .enum(['pending', 'active', 'completed', 'archived'])
      .optional(),
    completion_message: z.string().max(1000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  })

// ─────────────────────────────────────────────────────────────────────────────
// Helper — verify the requesting user is an active member of the workspace.
// Returns the user's membership row or null.
// ─────────────────────────────────────────────────────────────────────────────

async function getActiveMembership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workspaceId: string,
  supabaseUserId: string
) {
  // 1. First, check if the user is the explicit creator/owner in the workspaces table.
  // This serves as a "god mode" for the owner to prevent "not a member" lockouts.
  const { data: wsData } = await supabase
    .from('workspaces')
    .select('created_by')
    .eq('id', workspaceId)
    .maybeSingle()

  if (wsData?.created_by === supabaseUserId) {
    return { role: 'owner', status: 'active', id: 'owner-synthetic' }
  }

  // 2. Fallback to standard membership table check
  const { data, error } = await supabase
    .from('workspace_members')
    .select('id, role, status')
    .eq('workspace_id', workspaceId)
    .eq('user_id', supabaseUserId)
    .in('status', ['active', 'joined'])
    .maybeSingle()

  if (error) {
    console.error('[workspaces/[id]] membership check error:', error)
    return null
  }
  return data
}

// ─────────────────────────────────────────────────────────────────────────────
// Route params type
// ─────────────────────────────────────────────────────────────────────────────

type Params = { params: Promise<{ workspaceId: string }> }

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/workspaces/[workspaceId]
//
// Returns full workspace detail including all active members with their
// user profiles. Only accessible by workspace members.
//
// Response: { workspace, members }
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(_request: NextRequest, { params }: Params) {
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

    const adminSupabase = await createAdminClient()

    // ── Verify membership ─────────────────────────────────────────────────
    const membership = await getActiveMembership(adminSupabase as any, workspaceId, supabaseUserId)
    if (!membership) {
      return Response.json(
        { error: 'Forbidden', message: 'You are not a member of this workspace.' },
        { status: 403 }
      )
    }

    // ── Fetch workspace row ───────────────────────────────────────────────
    const { data: workspace, error: wsError } = await adminSupabase
      .from('workspaces')
      .select('*')
      .eq('id', workspaceId)
      .single() as { data: Workspace | null, error: any }

    if (wsError || !workspace) {
      return Response.json({ error: 'Workspace not found' }, { status: 404 })
    }

    // ── Block access to completed projects for non-owners ─────────────────
    if (workspace.workspace_status === 'completed' && membership.role !== 'owner') {
      return Response.json(
        { 
          error: 'Forbidden', 
          message: `Owner has marked this project as complete: "${workspace.completion_message || 'Completed'}"`,
          is_completed: true,
          completion_message: workspace.completion_message
        },
        { status: 403 }
      )
    }

    // ── Block access to pending projects until payment is made ────────────
    if (workspace.workspace_status === 'pending') {
      return Response.json(
        { 
          error: 'Payment Required', 
          message: 'This workspace requires an active subscription. Please complete your payment.',
          is_pending: true,
        },
        { status: 402 }
      )
    }

    // ── Fetch all active members with user profiles ────────────────────────
    const { data: members, error: membersError } = await adminSupabase
      .from('workspace_members')
      .select(
        `
        id,
        role,
        project_role,
        status,
        joined_at,
        user:user_id (
          id,
          full_name,
          username,
          avatar_url,
          tagline,
          primary_domain,
          primary_profession,
          current_status,
          github_url,
          linkedin_url,
          is_verified,
          overall_rating,
          collab_count
        )
        `
      )
      .eq('workspace_id', workspaceId)
      .eq('status', 'active')
      .order('joined_at', { ascending: true })

    if (membersError) {
      console.error('[workspaces/[id]] GET members error:', membersError)
      return Response.json({ error: membersError.message }, { status: 500 })
    }

    return Response.json(
      {
        workspace,
        members: members ?? [],
        my_role: membership.role,
      },
      { status: 200 }
    )
  } catch (err) {
    console.error('[workspaces/[id]] Unexpected GET error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/workspaces/[workspaceId]
//
// Updates workspace metadata. Only the workspace owner or lead may update.
// Fields: name, description, compensation_terms, workspace_status, completion_message
//
// Response: { workspace }
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params

    if (!workspaceId) {
      return Response.json({ error: 'workspaceId is required' }, { status: 400 })
    }

    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Rate limit ────────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    // ── Resolve Supabase user ─────────────────────────────────────────────
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const adminSupabase = await createAdminClient()

    // ── Verify membership ─────────────────────────────────────────────────
    const membership = await getActiveMembership(adminSupabase as any, workspaceId, supabaseUserId)
    if (!membership) {
      return Response.json(
        { error: 'Forbidden', message: 'You are not a member of this workspace.' },
        { status: 403 }
      )
    }

    // ── Only owner / admin can update ──────────────────────────────────────
    if (!['owner', 'admin'].includes(membership.role ?? '')) {
      return Response.json(
        { error: 'Forbidden', message: 'Only the workspace owner or admins can update settings.' },
        { status: 403 }
      )
    }

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = UpdateWorkspaceSchema.safeParse(body)
    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors
      return Response.json(
        {
          error: 'Validation failed',
          message: Object.entries(fieldErrors)
            .map(([field, msgs]) => `${field}: ${(msgs ?? []).join(', ')}`)
            .join(' | '),
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      )
    }

    // ── Only Owner can rename, archive or mark complete ───────────────────
    const isOwnerAction = 
      parsed.data.name !== undefined || 
      parsed.data.workspace_status === 'completed' ||
      parsed.data.workspace_status === 'archived'

    if (isOwnerAction && membership.role !== 'owner' && membership.role !== 'admin') {
      return Response.json(
        { error: 'Forbidden', message: 'You do not have permission to perform this action.' },
        { status: 403 }
      )
    }

    // ── Special logic for Completion ───────────────────
    if (parsed.data.workspace_status === 'completed' && !parsed.data.completion_message) {
      return Response.json(
        { error: 'Bad Request', message: 'A completion message is compulsory.' },
        { status: 400 }
      )
    }

    // ── Build update payload ─────────────────────
    const updatePayload: Record<string, any> = {}
    if (parsed.data.name !== undefined) updatePayload.name = parsed.data.name
    if (parsed.data.description !== undefined) updatePayload.description = parsed.data.description
    if (parsed.data.compensation_terms !== undefined) updatePayload.compensation_terms = parsed.data.compensation_terms
    if (parsed.data.tech_domain !== undefined) updatePayload.tech_domain = parsed.data.tech_domain
    if (parsed.data.project_type !== undefined) updatePayload.project_type = parsed.data.project_type
    if (parsed.data.workspace_status !== undefined) updatePayload.workspace_status = parsed.data.workspace_status
    if (parsed.data.completion_message !== undefined) updatePayload.completion_message = parsed.data.completion_message


    // Get current record for comparison
    const { data: currentWs } = await adminSupabase
      .from('workspaces')
      .select('name, workspace_status')
      .eq('id', workspaceId)
      .single()

    const nameChanged = parsed.data.name !== undefined && currentWs?.name !== parsed.data.name
    const statusChanged = parsed.data.workspace_status !== undefined && currentWs?.workspace_status !== parsed.data.workspace_status

    const { data: updated, error: updateError } = await adminSupabase
      .from('workspaces')
      .update(updatePayload)
      .eq('id', workspaceId)
      .select('*')
      .single() as any

    if (updateError || !updated) {
      return Response.json({ error: updateError?.message ?? 'Failed to update' }, { status: 500 })
    }

    // ── Log activity ────────────────────────────────────────────────────
    const { data: user } = await adminSupabase
      .from('users')
      .select('full_name, avatar_url')
      .eq('id', supabaseUserId)
      .single()

    const responderLabel = membership.role === 'owner' ? 'Owner' : 'An admin'

    await adminSupabase.rpc('fn_log_workspace_activity' as any, {
      p_workspace_id: workspaceId,
      p_user_id:      supabaseUserId,
      p_type:         'edited',
      p_user_name:    user?.full_name || responderLabel,
      p_user_avatar:  user?.avatar_url,
      p_metadata:     { role: membership.role }
    })

    // ── System Messages & Notifications ─────────────────────────────────
    if (nameChanged) {
      await adminSupabase.from('messages').insert({
        workspace_id: workspaceId,
        sender_id: supabaseUserId,
        content: `${responderLabel} has renamed the team to "${updated.name}"`,
        is_encrypted: false,
        is_system_message: true,
        message_type: 'system'
      })
    }

    if (statusChanged && updated.workspace_status === 'completed') {
      // 1. Notify all members
      const { data: members } = await adminSupabase
        .from('workspace_members')
        .select('user_id')
        .eq('workspace_id', workspaceId)
        .eq('status', 'active')

      if (members) {
        const notifs = members.map(m => ({
          user_id: m.user_id,
          type: 'workspace_completed',
          message: `Project "${updated.name}" has been marked complete by ${responderLabel.toLowerCase()}.`,
          reference_id: workspaceId,
          reference_type: 'workspace',
          action_data: { 
            workspace_name: updated.name,
            message: updated.completion_message 
          }
        }))
        await adminSupabase.from('notifications').insert(notifs)
      }

      // 2. System message
      await adminSupabase.from('messages').insert({
        workspace_id: workspaceId,
        sender_id: supabaseUserId,
        content: `Project has been marked complete. Message: ${updated.completion_message}`,
        is_encrypted: false,
        is_system_message: true,
        message_type: 'system'
      })

      // 3. Schedule subscription cancellation at end of billing cycle.
      //    The workspace project is 'completed' but the team still has paid-for
      //    days left \u2014 do NOT lock immediately. Mark as pending_cancellation so
      //    the yellow banner shows but all features remain active until cycle end.
      try {
        const now = new Date().toISOString()
        const { data: wsSub } = await adminSupabase
          .from('workspace_subscriptions')
          .select('razorpay_subscription_id, status, billing_cycle_end')
          .eq('workspace_id', workspaceId)
          .single()

        // Mark as pending_cancellation in DB \u2014 workspace stays usable until billing_cycle_end.
        // The Razorpay webhook (subscription.cancelled) will set status='cancelled' at cycle end.
        await adminSupabase
          .from('workspace_subscriptions')
          .update({
            status:       'pending_cancellation',
            auto_renew:   false,
            cancelled_at: now,
            updated_at:   now,
          })
          .eq('workspace_id', workspaceId)

        // Cancel at cycle end on Razorpay (best-effort, non-fatal)
        if (wsSub?.razorpay_subscription_id && !['cancelled', 'pending_cancellation'].includes(wsSub.status ?? '')) {
          try {
            const { razorpay } = await import('@/lib/razorpay')
            // true = cancel_at_cycle_end (NOT immediately)
            await razorpay.subscriptions.cancel(wsSub.razorpay_subscription_id, true)
          } catch (rzpErr) {
            console.warn('[workspaces/[id]] Razorpay subscription cancel failed (non-fatal):', rzpErr)
          }
        }
      } catch (cancelErr) {
        console.error('[workspaces/[id]] Failed to schedule subscription cancellation on completion:', cancelErr)
      }
    }

    return Response.json({ workspace: updated }, { status: 200 })
  } catch (err) {
    console.error('[workspaces/[id]] Unexpected PATCH error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/workspaces/[workspaceId]
//
// Permanently deletes a workspace (owner-only).
// Before removing database rows, all files uploaded to Cloudflare R2 for this
// workspace are collected and batch-purged so no orphaned objects remain.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Converts a full public CDN URL like
 *   https://pub-xxx.r2.dev/attachments/clerkId/uuid.pdf
 * into the raw R2 object key:
 *   attachments/clerkId/uuid.pdf
 *
 * Returns null if the URL does not belong to our R2 bucket.
 */
function urlToR2Key(url: string): string | null {
  if (!url) return null
  const base = PUBLIC_URL.replace(/\/$/, '')
  if (!url.startsWith(base + '/')) return null
  return url.slice(base.length + 1) // strip leading slash too
}

/**
 * Batch-delete an array of R2 keys (max 1 000 per call, as per S3 spec).
 * Errors are logged but never thrown — a failed purge must not block DB deletion.
 */
async function purgeR2Keys(keys: string[]): Promise<void> {
  if (!keys.length) return
  try {
    const s3 = getS3Client()
    // Split into chunks of 1 000 (S3/R2 limit per DeleteObjects call)
    for (let i = 0; i < keys.length; i += 1000) {
      const chunk = keys.slice(i, i + 1000)
      const command = new DeleteObjectsCommand({
        Bucket: BUCKET_NAME,
        Delete: {
          Objects: chunk.map(Key => ({ Key })),
          Quiet: true, // suppress per-object success entries in the response
        },
      })
      const result = await s3.send(command)
      if (result.Errors?.length) {
        console.error(
          `[workspace DELETE] R2 purge had ${result.Errors.length} error(s):`,
          result.Errors
        )
      } else {
        console.log(`[workspace DELETE] Purged ${chunk.length} R2 object(s).`)
      }
    }
  } catch (err) {
    // Never let an R2 failure prevent the DB deletion from completing
    console.error('[workspace DELETE] R2 purge failed (non-fatal):', err)
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    if (!workspaceId) return Response.json({ error: 'workspaceId is required' }, { status: 400 })

    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // ── Ownership check ───────────────────────────────────────────────────
    const { data: workspace, error: wsError } = await adminClient
      .from('workspaces')
      .select('id, created_by, name')
      .eq('id', workspaceId)
      .single()

    if (wsError || !workspace)
      return Response.json({ error: 'Workspace not found' }, { status: 404 })
    if (workspace.created_by !== supabaseUserId)
      return Response.json(
        { error: 'Forbidden', message: 'Only the workspace owner can permanently delete this workspace.' },
        { status: 403 }
      )

    // ── Step 1: Collect all R2 file URLs before touching the DB ───────────
    const r2Keys: string[] = []

    // 1a. Message attachments
    const { data: messagesWithFiles } = await adminClient
      .from('messages')
      .select('attachment_url')
      .eq('workspace_id', workspaceId)
      .not('attachment_url', 'is', null)

    for (const row of messagesWithFiles ?? []) {
      const key = urlToR2Key((row as any).attachment_url ?? '')
      if (key) r2Keys.push(key)
    }

    // 1b. Legal / contract documents
    const { data: legalDocs } = await adminClient
      .from('workspace_legal_documents')
      .select('document_url')
      .eq('workspace_id', workspaceId)
      .not('document_url', 'is', null)

    for (const row of legalDocs ?? []) {
      const key = urlToR2Key((row as any).document_url ?? '')
      if (key) r2Keys.push(key)
    }

    console.log(`[workspace DELETE] Found ${r2Keys.length} R2 object(s) to purge for workspace ${workspaceId}.`)

    // ── Step 2: Purge all R2 objects (non-blocking — won't abort DB delete) ─
    await purgeR2Keys(r2Keys)

    // ── Step 3: Delete DB records in dependency order ─────────────────────

    // 3a. Collaboration requests
    await adminClient.from('collaboration_requests').delete().eq('workspace_id', workspaceId)

    // 3b. Messages (attachment_url rows already captured above)
    await adminClient.from('messages').delete().eq('workspace_id', workspaceId)

    // 3c. Legal documents
    await adminClient.from('workspace_legal_documents').delete().eq('workspace_id', workspaceId)

    // 3d. Workspace members
    await adminClient.from('workspace_members').delete().eq('workspace_id', workspaceId)

    // 3e. Workspace subscriptions
    await adminClient.from('workspace_subscriptions').delete().eq('workspace_id', workspaceId)

    // 3f. The workspace row itself (cascade handles remaining child tables)
    const { error: deleteError } = await adminClient
      .from('workspaces')
      .delete()
      .eq('id', workspaceId)

    if (deleteError) throw deleteError

    return Response.json(
      { message: 'Workspace and all associated files permanently deleted.' },
      { status: 200 }
    )
  } catch (err: any) {
    console.error('[workspaces/[id]] Unexpected DELETE error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}
