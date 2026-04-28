import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const RespondSchema = z.object({
  reclaim_id: z.string().uuid(),
  action:     z.enum(['accepted', 'declined']),
})

export async function POST(request: NextRequest, context: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await context.params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const body = await request.json()
    const parsed = RespondSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Invalid body', details: parsed.error.flatten() }, { status: 400 })
    }

    const { reclaim_id, action } = parsed.data
    const supabase = await createClient()

    // 1. Resolve responder UUID
    const { data: user } = await supabase.from('users').select('id, full_name').eq('clerk_id', clerkId).single()
    if (!user) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // 2. Fetch reclaim request + verify ownership
    const { data: reclaim, error: fetchErr } = await adminClient
      .from('ownership_reclaim_requests')
      .select('*')
      .eq('id', reclaim_id)
      .eq('workspace_id', workspaceId)
      .single()

    if (fetchErr || !reclaim) {
      return Response.json({ error: 'Reclaim request not found' }, { status: 404 })
    }

    if (reclaim.current_owner_id !== user.id) {
      return Response.json({ error: 'Forbidden: You are not the owner of this workspace' }, { status: 403 })
    }

    if (reclaim.status !== 'pending') {
      return Response.json({ error: 'Request has already been handled' }, { status: 400 })
    }

    // 3. ATOMIC TRANSACTION (via Admin Client)
    if (action === 'accepted') {
      // Step A: Update reclaim request
      await adminClient
        .from('ownership_reclaim_requests')
        .update({ status: 'accepted' }) // responded_at handled by DB trigger
        .eq('id', reclaim_id)

      // Step B: Flip ownership in workspaces table
      // We update created_by because that's what the deletion logic checks
      const { error: wsUpdateErr } = await adminClient
        .from('workspaces')
        .update({ created_by: reclaim.requester_id })
        .eq('id', workspaceId)

      if (wsUpdateErr) {
        console.error('[reclaim/respond] Workspace owner update failed:', wsUpdateErr)
        return Response.json({ error: 'Failed to update workspace owner' }, { status: 500 })
      }

      // Step C: Update roles in workspace_members
      // 1. Demote old owner to member (transferred status)
      await adminClient
        .from('workspace_members')
        .update({ 
          role: 'member',
          status: 'transferred'
        })
        .eq('workspace_id', workspaceId)
        .eq('user_id', reclaim.current_owner_id)

      // 2. Promote new owner to owner (active status)
      await adminClient
        .from('workspace_members')
        .update({ 
          role: 'owner',
          status: 'active'
        })
        .eq('workspace_id', workspaceId)
        .eq('user_id', reclaim.requester_id)

      // Step D: Insert into ownership_transfers (log)
      try {
        await adminClient
          .from('ownership_transfers')
          .insert({
            workspace_id:    workspaceId,
            from_user_id:    reclaim.current_owner_id,
            to_user_id:      reclaim.requester_id,
            transfer_type:   'reclaim',
            transfer_reason: reclaim.message || 'Accepted reclaim request'
          })
      } catch (err) {
        console.warn('[reclaim/respond] Log to ownership_transfers failed', err)
      }
    } else {
      // Just mark as declined
      await adminClient
        .from('ownership_reclaim_requests')
        .update({ status: 'declined' })
        .eq('id', reclaim_id)
    }

    // 4. Notifications
    const { data: workspace } = await adminClient.from('workspaces').select('name').eq('id', workspaceId).single()
    const workspaceName = workspace?.name || 'the workspace'

    if (action === 'accepted') {
      // Notify ALL active members
      const { data: requester } = await adminClient.from('users').select('full_name').eq('id', reclaim.requester_id).single()
      const requesterName = requester?.full_name || 'A team member'

      const { data: members } = await adminClient
        .from('workspace_members')
        .select('user_id')
        .eq('workspace_id', workspaceId)
        .in('status', ['active', 'transferred'])

      if (members && members.length > 0) {
        const notifs = members.map(m => ({
          user_id: m.user_id,
          type: 'ownership_transferred',
          reference_id: workspaceId,
          reference_type: 'workspace',
          title: `Ownership Transferred: ${workspaceName}`,
          content: m.user_id === reclaim.requester_id
            ? `You are now the Owner of ${workspaceName}.`
            : `${user.full_name} transferred ownership to ${requesterName} in ${workspaceName}.`,
          action_data: {
            workspace_id: workspaceId,
            workspace_name: workspaceName,
            from_user_id: reclaim.current_owner_id,
            from_user_name: user.full_name,
            to_user_id: reclaim.requester_id,
            to_user_name: requesterName,
            transfer_type: 'reclaim'
          }
        }))
        await adminClient.from('notifications').insert(notifs as any)
      }
    } else {
      // Only notify requester of decline
      await adminClient.from('notifications').insert({
        user_id: reclaim.requester_id,
        type: 'collab_rejected',
        reference_id: workspaceId,
        reference_type: 'workspace',
        title: `Reclaim Request Declined`,
        message: `Your ownership reclaim request for ${workspaceName} was declined.`,
        action_data: {
          workspace_id: workspaceId,
          workspace_name: workspaceName,
          sender_name: user.full_name,
          rejection_reason: 'Request was declined by the current owner.'
        }
      } as any)
    }

    return Response.json({ success: true, action })
  } catch (err) {
    console.error('[reclaim/respond] Error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
