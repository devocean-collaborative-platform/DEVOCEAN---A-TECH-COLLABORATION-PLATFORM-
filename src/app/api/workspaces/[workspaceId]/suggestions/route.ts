import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { NextRequest } from 'next/server'
import { createWorkspaceNotification } from '@/lib/workspace/notifications'

type Params = { params: Promise<{ workspaceId: string }> }

// ─── GET: Fetch all suggestions for a workspace ───────────────────────────────
export async function GET(req: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // Verify membership
    const { data: member } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })

    const { data, error } = await adminClient
      .from('workspace_suggestions')
      .select(`
        *,
        creator:users!workspace_suggestions_created_by_fkey(id, full_name, avatar_url),
        assignee:users!workspace_suggestions_assigned_to_fkey(id, full_name, avatar_url),
        votes:suggestion_votes(user_id, vote_type),
        comments:suggestion_comments(
          id, comment, created_at, user_id,
          user:users!suggestion_comments_user_id_fkey(id, full_name, avatar_url)
        )
      `)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })

    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json(data ?? [])
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}

// ─── POST: Create a new suggestion ───────────────────────────────────────────
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const body = await req.json()
    const { title, description, category, assigned_to } = body
    if (!title?.trim()) return Response.json({ error: 'Title required' }, { status: 400 })

    const adminClient = await createAdminClient()

    // Verify membership
    const { data: member } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })

    const { data, error } = await adminClient
      .from('workspace_suggestions')
      .insert({
        workspace_id: workspaceId,
        created_by: supabaseUserId,
        title: title.trim(),
        description: description?.trim() || null,
        category: category || 'Feature Request',
        assigned_to: assigned_to || null,
        status: 'Pending Review',
      })
      .select(`
        *,
        creator:users!workspace_suggestions_created_by_fkey(id, full_name, avatar_url),
        assignee:users!workspace_suggestions_assigned_to_fkey(id, full_name, avatar_url),
        votes:suggestion_votes(user_id, vote_type),
        comments:suggestion_comments(
          id, comment, created_at, user_id,
          user:users!suggestion_comments_user_id_fkey(id, full_name, avatar_url)
        )
      `)
      .single()

    if (error) return Response.json({ error: error.message }, { status: 500 })

    // Fire workspace notification so all members see it in the bell panel
    try {
      const actorName = data.creator?.full_name ?? 'Someone'
      const assigneeName = data.assignee?.full_name ?? null

      await createWorkspaceNotification({
        workspaceId,
        actorId: supabaseUserId,
        type: 'suggestion_created',
        title: `New suggestion: "${data.title}"`,
        body: assigneeName
          ? `${actorName} suggested "${data.title}" and wants approval from ${assigneeName}.`
          : `${actorName} submitted a suggestion: "${data.title}" — awaiting team review.`,
        metadata: {
          actor_name:   actorName,
          actor_avatar: data.creator?.avatar_url ?? null,
          suggestion_id: data.id,
          suggestion_title: data.title,
          category: data.category,
          assignee: data.assignee
            ? { id: data.assignee.id, full_name: data.assignee.full_name, avatar_url: data.assignee.avatar_url }
            : null,
        },
        referenceId:   data.id,
        referenceType: 'workspace_suggestions',
      })
    } catch (notifErr) {
      console.error('[SUGGESTIONS_POST] Notification error (non-fatal):', notifErr)
    }

    return Response.json(data, { status: 201 })
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}

// ─── PATCH: Vote / Comment / Change Status / Convert to Task ─────────────────
export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const body = await req.json()
    const { id, status, action, vote_type, comment } = body

    const adminClient = await createAdminClient()

    // Verify membership
    const { data: member } = await adminClient
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })

    // ── Vote ──────────────────────────────────────────────────────────────────
    if (action === 'vote') {
      const { data: existing } = await adminClient
        .from('suggestion_votes')
        .select('id, vote_type')
        .eq('suggestion_id', id)
        .eq('user_id', supabaseUserId)
        .maybeSingle()

      if (existing) {
        if (existing.vote_type === vote_type) {
          // Toggle off
          await adminClient.from('suggestion_votes').delete().eq('id', existing.id)
        } else {
          // Switch vote
          await adminClient.from('suggestion_votes').update({ vote_type }).eq('id', existing.id)
        }
      } else {
        await adminClient.from('suggestion_votes').insert({ suggestion_id: id, user_id: supabaseUserId, vote_type })
      }
      return Response.json({ ok: true })
    }

    // ── Add Comment ───────────────────────────────────────────────────────────
    if (action === 'comment') {
      if (!comment?.trim()) return Response.json({ error: 'Comment required' }, { status: 400 })
      const { data, error } = await adminClient
        .from('suggestion_comments')
        .insert({ suggestion_id: id, user_id: supabaseUserId, comment: comment.trim() })
        .select(`id, comment, created_at, user_id, user:users!suggestion_comments_user_id_fkey(id, full_name, avatar_url)`)
        .single()
      if (error) return Response.json({ error: error.message }, { status: 500 })
      return Response.json(data, { status: 201 })
    }

    // ── Convert to Task ───────────────────────────────────────────────────────
    if (action === 'convert_to_task') {
      const isAuthority = member.role === 'owner' || member.role === 'admin'
      if (!isAuthority) return Response.json({ error: 'Only owners/admins can convert to task' }, { status: 403 })

      const { data: suggestion } = await adminClient
        .from('workspace_suggestions')
        .select('*')
        .eq('id', id)
        .single()
      if (!suggestion) return Response.json({ error: 'Not found' }, { status: 404 })

      const { data: task, error: taskError } = await adminClient
        .from('workspace_tasks')
        .insert({
          workspace_id: workspaceId,
          title: suggestion.title,
          description: suggestion.description,
          status: 'todo',
          priority: 'medium',
          created_by: supabaseUserId,
          assignee_ids: suggestion.assigned_to ? [suggestion.assigned_to] : [],
        })
        .select()
        .single()
      if (taskError) return Response.json({ error: taskError.message }, { status: 500 })

      await adminClient.from('workspace_suggestions')
        .update({ status: 'Implemented' })
        .eq('id', id)

      return Response.json({ task })
    }

    // ── Update Status ─────────────────────────────────────────────────────────
    if (status) {
      const isAuthority = member.role === 'owner' || member.role === 'admin'
      if (!isAuthority) return Response.json({ error: 'Only owners/admins can change status' }, { status: 403 })

      const { error } = await adminClient
        .from('workspace_suggestions')
        .update({ status, reviewed_by: supabaseUserId })
        .eq('id', id)
      if (error) return Response.json({ error: error.message }, { status: 500 })
      return Response.json({ ok: true })
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 })
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}

// ─── DELETE: Remove comment or suggestion ────────────────────────────────────
export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    const commentId = searchParams.get('commentId')

    const adminClient = await createAdminClient()

    if (commentId) {
      const { data: c } = await adminClient
        .from('suggestion_comments')
        .select('user_id')
        .eq('id', commentId)
        .maybeSingle()
      if (c && c.user_id !== supabaseUserId) return Response.json({ error: 'Forbidden' }, { status: 403 })
      await adminClient.from('suggestion_comments').delete().eq('id', commentId)
      return Response.json({ ok: true })
    }

    if (id) {
      const { data: s } = await adminClient
        .from('workspace_suggestions')
        .select('created_by')
        .eq('id', id)
        .maybeSingle()
      if (s && s.created_by !== supabaseUserId) return Response.json({ error: 'Forbidden' }, { status: 403 })
      await adminClient.from('workspace_suggestions').delete().eq('id', id)
      return Response.json({ ok: true })
    }

    return Response.json({ error: 'Missing id or commentId' }, { status: 400 })
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 })
  }
}
