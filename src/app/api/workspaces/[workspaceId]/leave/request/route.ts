import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const LeaveRequestSchema = z.object({
  message: z.string().min(10, 'Message must be at least 10 characters').max(500),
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

    // 1. Verify membership and role (Owners cannot leave via request, they transfer or delete)
    const { data: membership, error: memError } = await supabase
      .from('workspace_members' as any)
      .select('role, status, leave_request_status')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .maybeSingle()

    if (memError || !membership) {
        return Response.json({ error: 'Forbidden', message: 'You are not a member of this workspace.' }, { status: 403 })
    }
    
    const m = membership as any

    if (m.role === 'owner') {
        return Response.json({ error: 'Forbidden', message: 'Owners cannot leave. Please transfer ownership or delete the team.' }, { status: 403 })
    }

    if (m.leave_request_status === 'PENDING') {
        return Response.json({ error: 'Forbidden', message: 'You already have a pending leave request.' }, { status: 403 })
    }

    // 2. Parse body
    const body = await request.json()
    const parsed = LeaveRequestSchema.safeParse(body)
    if (!parsed.success) return Response.json({ error: 'Invalid data', issues: parsed.error.flatten() }, { status: 400 })

    const adminSupabase = await createAdminClient()

    // 3. Update membership status to PENDING request
    const { error: updateError } = await adminSupabase
      .from('workspace_members')
      .update({
        leave_request_status: 'PENDING',
        leave_request_message: parsed.data.message
      } as any)
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)

    if (updateError) return Response.json({ error: updateError.message }, { status: 500 })

    // 4. Fetch Workspace details
    const { data: workspace } = await adminSupabase
      .from('workspaces')
      .select('created_by, name')
      .eq('id', workspaceId)
      .single()

    // 5. Fetch Owner and Admins to notify
    const { data: authorities } = await adminSupabase
      .from('workspace_members')
      .select('user_id, role')
      .eq('workspace_id', workspaceId)
      .in('role', ['owner', 'admin'])

    if (authorities && workspace) {
      const { data: sender } = await adminSupabase
        .from('users')
        .select('full_name')
        .eq('id', supabaseUserId)
        .single()

      const notifications = authorities
        .filter(auth => {
          // If requester is Admin, only notify Owner
          if (m.role === 'admin') return auth.role === 'owner'
          // If requester is Member, notify both Owner and Admins (except themselves)
          return auth.user_id !== supabaseUserId
        })
        .map(auth => ({
          user_id: auth.user_id,
          sender_id: supabaseUserId, // [STABILITY] Explicit sender ID
          type: 'team_leave_request', // Specific type for leave requests
          message: m.role === 'admin'
            ? `${sender?.full_name} from ${workspace.name} want to leave the admin role`
            : `${sender?.full_name || 'A member'} has requested to leave "${workspace.name}".`,
          reference_id: workspaceId,
          reference_type: 'workspace',
          action_data: {
            requester_id: supabaseUserId,
            workspace_id: workspaceId,
            workspace_role: m.role, // Added real-time role
            message: parsed.data.message,
            type: 'leave_request'
          }
        }))

      if (notifications.length > 0) {
        await adminSupabase.from('notifications').insert(notifications)
      }
    }

    return Response.json({ success: true }, { status: 200 })

  } catch (err) {
    console.error('[leave/request] POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
