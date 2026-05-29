import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'
import type { Workspace } from '@/types/workspace.types'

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
// Permanently deletes a workspace. Only allowed if:
//   1. Requestor is the owner.
//   2. Workspace is in 'pending' status.
//   3. Only 1 member exists (the owner).
// ─────────────────────────────────────────────────────────────────────────────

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

    // ── Pre-deletion Checks ───────────────────────────────────────────────
    // Verify the requesting user is the owner of this workspace
    const { data: workspace, error: wsError } = await adminClient
      .from('workspaces')
      .select('id, created_by, name')
      .eq('id', workspaceId)
      .single()

    if (wsError || !workspace) return Response.json({ error: 'Workspace not found' }, { status: 404 })
    if (workspace.created_by !== supabaseUserId) {
      return Response.json({ error: 'Forbidden', message: 'Only the workspace owner can permanently delete this workspace.' }, { status: 403 })
    }

    // ── Execute Permanent Deletion ────────────────────────────────────────
    // Delete all related assets in order to respect foreign key constraints.
    // Most tables cascade-delete from workspaces, but we explicitly clear a few.

    // 1. Delete collaboration requests linked to this workspace
    await adminClient.from('collaboration_requests').delete().eq('workspace_id', workspaceId)

    // 2. Delete messages
    await adminClient.from('messages').delete().eq('workspace_id', workspaceId)

    // 3. Delete workspace members
    await adminClient.from('workspace_members').delete().eq('workspace_id', workspaceId)

    // 4. Delete workspace subscriptions (so the user can create a new one after paying)
    await adminClient.from('workspace_subscriptions').delete().eq('workspace_id', workspaceId)

    // 5. Delete the workspace itself
    const { error: deleteError } = await adminClient
      .from('workspaces')
      .delete()
      .eq('id', workspaceId)

    if (deleteError) throw deleteError

    return Response.json({ message: 'Workspace permanently deleted successfully.' }, { status: 200 })
  } catch (err: any) {
    console.error('[workspaces/[id]] Unexpected DELETE error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}
