import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const UpdateMilestoneSchema = z.object({
  status: z.enum(['pending', 'completed']),
})

type Params = { params: Promise<{ workspaceId: string; milestoneId: string }> }

async function getActiveMembership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workspaceId: string,
  supabaseUserId: string
) {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('id, role, status')
    .eq('workspace_id', workspaceId)
    .eq('user_id', supabaseUserId)
    .eq('status', 'active')
    .maybeSingle()

  if (error) return null
  return data
}

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/workspaces/[workspaceId]/milestones/[milestoneId]
// Updates a milestone status. Only owner/lead can update.
// ─────────────────────────────────────────────────────────────────────────────
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId, milestoneId } = await params
    if (!workspaceId || !milestoneId) return Response.json({ error: 'Missing parameters' }, { status: 400 })

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createClient()

    const membership = await getActiveMembership(supabase, workspaceId, supabaseUserId)
    if (!membership) return Response.json({ error: 'Forbidden', message: 'Not a member' }, { status: 403 })

    if (!['owner', 'admin'].includes(membership.role ?? '')) {
      return Response.json({ error: 'Forbidden', message: 'Only owner/admin can update milestones' }, { status: 403 })
    }

    let body
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const parsed = UpdateMilestoneSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', issues: parsed.error.flatten() }, { status: 400 })
    }

    const adminClient = await createAdminClient()

    // Get current milestone
    const { data: currentMilestone, error: fetchError } = await adminClient
      .from('workspace_milestones')
      .select('title, status')
      .eq('id', milestoneId)
      .eq('workspace_id', workspaceId)
      .single()

    if (fetchError || !currentMilestone) {
      return Response.json({ error: 'Milestone not found' }, { status: 404 })
    }

    const updateData: any = { status: parsed.data.status }
    if (parsed.data.status === 'completed') {
      updateData.signed_off_by = supabaseUserId
    } else {
      updateData.signed_off_by = null
    }

    const { data: milestone, error } = await adminClient
      .from('workspace_milestones')
      .update(updateData)
      .eq('id', milestoneId)
      .eq('workspace_id', workspaceId)
      .select('*')
      .single()

    if (error) throw error

    // System message
    if (currentMilestone.status !== parsed.data.status) {
      const action = parsed.data.status === 'completed' ? 'completed' : 're-opened'
      await adminClient.from('messages').insert({
        workspace_id: workspaceId,
        sender_id: supabaseUserId,
        content: `Milestone ${action}: "${milestone.title}"`,
        is_encrypted: false,
        is_system_message: true,
        message_type: 'system'
      })
    }

    return Response.json({ milestone }, { status: 200 })
  } catch (err: any) {
    console.error('[milestones] PUT error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/workspaces/[workspaceId]/milestones/[milestoneId]
// Deletes a milestone. Only owner can delete.
// ─────────────────────────────────────────────────────────────────────────────
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { workspaceId, milestoneId } = await params
    if (!workspaceId || !milestoneId) return Response.json({ error: 'Missing parameters' }, { status: 400 })

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createClient()

    const membership = await getActiveMembership(supabase, workspaceId, supabaseUserId)
    if (!membership) return Response.json({ error: 'Forbidden', message: 'Not a member' }, { status: 403 })

    if (membership.role !== 'owner') {
      return Response.json({ error: 'Forbidden', message: 'Only owner can delete milestones' }, { status: 403 })
    }

    const adminClient = await createAdminClient()

    const { error } = await adminClient
      .from('workspace_milestones')
      .delete()
      .eq('id', milestoneId)
      .eq('workspace_id', workspaceId)

    if (error) throw error

    return Response.json({ success: true }, { status: 200 })
  } catch (err: any) {
    console.error('[milestones] DELETE error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
