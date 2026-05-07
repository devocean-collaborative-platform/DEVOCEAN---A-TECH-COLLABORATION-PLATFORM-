import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const RateOwnerSchema = z.object({
  communication: z.number().min(1).max(5),
  reliability: z.number().min(1).max(5),
  technical_skill: z.number().min(1).max(5),
  teamwork: z.number().min(1).max(5),
  transparency: z.number().min(1).max(5),
  comment: z.string().max(500).optional(),
})

type Params = { params: Promise<{ workspaceId: string }> }

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminSupabase = await createAdminClient()

    // 1. Verify membership and NOT owner
    const { data: membership, error: memError } = await adminSupabase
      .from('workspace_members')
      .select('role, status')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .single()

    if (memError || !membership) {
      return Response.json({ error: 'Forbidden', message: 'You are not a member of this workspace.' }, { status: 403 })
    }

    // Allow 'active' or 'joined' status
    const allowedStatuses = ['active', 'joined']
    if (!membership.status || !allowedStatuses.includes(membership.status)) {
      return Response.json({ error: 'Forbidden', message: `Your membership status is "${membership.status}". You must be active to rate the owner.` }, { status: 403 })
    }

    if (membership.role === 'owner') {
      return Response.json({ error: 'Forbidden', message: 'Owners cannot rate themselves.' }, { status: 403 })
    }

    // 2. Fetch Owner ID
    const { data: workspace } = await adminSupabase
      .from('workspaces')
      .select('created_by, name')
      .eq('id', workspaceId)
      .single()

    if (!workspace) return Response.json({ error: 'Workspace not found' }, { status: 404 })

    // 3. Parse and validate body
    const body = await request.json()
    const parsed = RateOwnerSchema.safeParse(body)
    if (!parsed.success) return Response.json({ error: 'Invalid data', issues: parsed.error.flatten() }, { status: 400 })

    const { communication, reliability, technical_skill, teamwork, transparency, comment } = parsed.data
    const overall_rating = (communication + reliability + technical_skill + teamwork + transparency) / 5



    // 4. Check if already rated
    const { data: existing } = await adminSupabase
      .from('collaboration_reviews')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('reviewer_id', supabaseUserId)
      .eq('reviewed_id', workspace.created_by)
      .maybeSingle()

    if (existing) {
      return Response.json({ error: 'Conflict', message: 'You have already rated the owner for this workspace.' }, { status: 409 })
    }

    // 5. Insert review
    const { error: insertError } = await adminSupabase
      .from('collaboration_reviews')
      .insert({
        workspace_id: workspaceId,
        reviewer_id: supabaseUserId,
        reviewed_id: workspace.created_by,
        communication,
        reliability,
        technical_skill,
        teamwork,
        transparency,
        overall_rating,
        comment
      })

    if (insertError) return Response.json({ error: insertError.message }, { status: 500 })

    // 6. Notify owner
    await adminSupabase.from('notifications').insert({
      user_id: workspace.created_by,
      sender_id: supabaseUserId, // [STABILITY] Explicit sender ID
      type: 'review_received',
      message: `You received a new rating for project "${workspace.name}".`,
      reference_id: workspaceId,
      reference_type: 'workspace'
    })

    return Response.json({ success: true }, { status: 201 })

  } catch (err) {
    console.error('[reviews/owner] POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
