import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const LeaveResponseSchema = z.object({
  requester_id: z.string().uuid(),
  action: z.enum(['APPROVED', 'DENIED']),
})

type Params = { params: Promise<{ workspaceId: string }> }

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const supabase = await createClient()

    // 1. Verify user is OWNER
    const { data: membership } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .single()

    if (!membership || (membership as any).role !== 'owner') {
      return Response.json({ error: 'Forbidden', message: 'Only the owner can respond to leave requests.' }, { status: 403 })
    }

    // 2. Parse body
    const body = await request.json()
    const parsed = LeaveResponseSchema.safeParse(body)
    if (!parsed.success) return Response.json({ error: 'Invalid data', issues: parsed.error.flatten() }, { status: 400 })

    const { requester_id, action } = parsed.data
    const adminSupabase = await createAdminClient()

    // 3. Update membership
    if (action === 'APPROVED') {
      // Set status to removed/left
      const { error: updateError } = await adminSupabase
        .from('workspace_members' as any)
        .update({
          status: 'left',
          leave_request_status: 'APPROVED',
          removal_reason: 'Voluntary Leave',
          removal_scheduled_at: new Date().toISOString()
        } as any)
        .eq('workspace_id', workspaceId)
        .eq('user_id', requester_id)

      if (updateError) return Response.json({ error: updateError.message }, { status: 500 })
    } else {
      // DENIED
      const { error: updateError } = await adminSupabase
        .from('workspace_members' as any)
        .update({
          leave_request_status: 'DENIED'
        } as any)
        .eq('workspace_id', workspaceId)
        .eq('user_id', requester_id)

      if (updateError) return Response.json({ error: updateError.message }, { status: 500 })
    }

    // 4. Notify requester
    const { data: workspace } = await adminSupabase
      .from('workspaces')
      .select('name')
      .eq('id', workspaceId)
      .single()

    await adminSupabase.from('notifications').insert({
      user_id: requester_id,
      sender_id: supabaseUserId, // [STABILITY] Explicit sender ID
      type: 'team_leave_response',
      message: `Your request to leave "${workspace?.name || 'the team'}" has been ${action.toLowerCase()}.`,
      reference_id: workspaceId,
      reference_type: 'workspace'
    })

    return Response.json({ success: true, action }, { status: 200 })

  } catch (err) {
    console.error('[leave/respond] POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
