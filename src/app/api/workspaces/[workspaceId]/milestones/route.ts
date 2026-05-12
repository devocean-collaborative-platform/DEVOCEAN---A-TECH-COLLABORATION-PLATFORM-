import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const CreateMilestoneSchema = z.object({
  title: z.string().min(3).max(100),
  description: z.string().max(500).optional().nullable(),
})

type Params = { params: Promise<{ workspaceId: string }> }

async function getActiveMembership(
  adminClient: any,
  workspaceId: string,
  supabaseUserId: string
) {
  const { data, error } = await adminClient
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
// GET /api/workspaces/[workspaceId]/milestones
// Returns all milestones for a workspace. Accessible by active members.
// ─────────────────────────────────────────────────────────────────────────────
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    if (!workspaceId) return Response.json({ error: 'workspaceId required' }, { status: 400 })

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()
    const membership = await getActiveMembership(adminClient, workspaceId, supabaseUserId)
    if (!membership) {
      return Response.json({ error: 'Forbidden', message: 'Not a member' }, { status: 403 })
    }

    const supabase = await createClient()

    const { data: milestones, error } = await supabase
      .from('workspace_milestones')
      .select(`
        *,
        created_by_user:users!created_by (id, full_name, avatar_url),
        signed_off_by_user:users!signed_off_by (id, full_name, avatar_url)
      `)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: true })

    if (error) throw error

    return Response.json({ milestones: milestones ?? [] }, { status: 200 })
    } catch (err: any) {
      console.error('[milestones] GET error:', err)
      return Response.json({ 
        error: 'Internal server error', 
        message: err.message || 'Unknown error'
      }, { status: 500 })
    }
  }

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/workspaces/[workspaceId]/milestones
// Creates a new milestone. Only workspace owner or lead can create.
// ─────────────────────────────────────────────────────────────────────────────
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    if (!workspaceId) return Response.json({ error: 'workspaceId required' }, { status: 400 })

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()
    const membership = await getActiveMembership(adminClient, workspaceId, supabaseUserId)
    if (!membership) {
      return Response.json({ error: 'Forbidden', message: 'Not a member' }, { status: 403 })
    }

    if (!['owner', 'admin', 'lead'].includes(membership.role ?? '')) {
      return Response.json({ error: 'Forbidden', message: 'Only owner/admin/lead can create milestones' }, { status: 403 })
    }

    let body
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const parsed = CreateMilestoneSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', issues: parsed.error.flatten() }, { status: 400 })
    }

    const { data: milestone, error } = await adminClient
      .from('workspace_milestones')
      .insert({
        workspace_id: workspaceId,
        title: parsed.data.title,
        description: parsed.data.description || null,
        created_by: supabaseUserId,
        status: 'pending'
      })
      .select('*')
      .single()

    if (error) throw error

    // System message
    await adminClient.from('messages').insert({
      workspace_id: workspaceId,
      sender_id: supabaseUserId,
      content: `Milestone created: "${milestone.title}"`,
      is_encrypted: false,
      is_system_message: true,
      message_type: 'system'
    })

    return Response.json({ milestone }, { status: 201 })
  } catch (err: any) {
    console.error('[milestones] POST error:', err)
    return Response.json({ 
      error: 'Internal server error', 
      message: err.message || 'Unknown error'
    }, { status: 500 })
  }
}
