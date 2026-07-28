import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { createGitHubIssueComment } from '@/lib/github/syncUtils'

type Params = { params: Promise<{ workspaceId: string; taskId: string }> }

export async function GET(request: Request, { params }: Params) {
  try {
    const p = await params
    const workspaceId = p.workspaceId
    const taskId = p.taskId
    
    console.error('=== GET COMMENTS START ===', workspaceId, taskId)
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

    if (!member) {
      console.error('=== NOT MEMBER ===')
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Get the task to check assignees
    const { data: task, error: taskErr } = await adminClient
      .from('workspace_tasks')
      .select('assignee_ids, created_by')
      .eq('task_id', taskId)
      .single()

    if (taskErr) console.error('=== TASK ERROR ===', taskErr)
    if (!task) return Response.json({ error: 'Task not found' }, { status: 404 })

    const isAuthority = member.role === 'owner' || member.role === 'admin'
    const isAssigned = task.assignee_ids?.includes(supabaseUserId)
    const isCreator = task.created_by === supabaseUserId

    if (!isAuthority && !isAssigned && !isCreator) {
      console.error('=== NO PERMS ===')
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    console.error('=== FETCHING COMMENTS ===')
    const { data: comments, error } = await adminClient
      .from('task_comments')
      .select(`
        id, comment, created_at, user_id,
        user:users(id, full_name, avatar_url, primary_profession)
      `)
      .eq('task_id', taskId)
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('[TASK_COMMENTS_GET]', error)
      return Response.json({ error: error.message }, { status: 500 })
    }

    console.error('=== GET SUCCESS ===', comments?.length)
    return Response.json(comments ?? [])
  } catch (err: any) {
    console.error('=== GET CATCH FATAL ===', err)
    return Response.json({ error: err.message, stack: err.stack }, { status: 500 })
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const p = await params
    const workspaceId = p.workspaceId
    const taskId = p.taskId
    
    console.error('=== POST COMMENTS START ===', workspaceId, taskId)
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

    if (!member) {
      console.error('=== POST NOT MEMBER ===')
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Get the task to check assignees + GitHub sync
    const { data: task, error: taskErr } = await adminClient
      .from('workspace_tasks')
      .select('assignee_ids, created_by, github_issue_number')
      .eq('task_id', taskId)
      .single()

    if (taskErr) console.error('=== POST TASK ERROR ===', taskErr)
    if (!task) return Response.json({ error: 'Task not found' }, { status: 404 })

    const isAuthority = member.role === 'owner' || member.role === 'admin'
    const isAssigned = task.assignee_ids?.includes(supabaseUserId)
    const isCreator = task.created_by === supabaseUserId

    if (!isAuthority && !isAssigned && !isCreator) {
      console.error('=== POST NO PERMS ===')
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const { comment } = body

    if (!comment?.trim()) {
      return Response.json({ error: 'Comment cannot be empty' }, { status: 400 })
    }

    console.error('=== INSERTING COMMENT ===')
    const { data: newComment, error } = await adminClient
      .from('task_comments')
      .insert({
        task_id: taskId,
        workspace_id: workspaceId,
        user_id: supabaseUserId,
        comment: comment.trim(),
      })
      .select(`
        id, comment, created_at, user_id,
        user:users(id, full_name, avatar_url, primary_profession)
      `)
      .single()

    if (error) {
      console.error('=== TASK_COMMENTS_POST ERR ===', error)
      return Response.json({ error: error.message }, { status: 500 })
    }

    console.error('=== POST SUCCESS ===')

    // GitHub Issues outbound sync — push comment to GitHub (fire-and-forget)
    if ((task as any).github_issue_number) {
      // Fetch author name for attribution
      adminClient
        .from('users')
        .select('full_name')
        .eq('id', supabaseUserId)
        .maybeSingle()
        .then(({ data: author }) => {
          createGitHubIssueComment(
            workspaceId,
            (task as any).github_issue_number,
            comment.trim(),
            author?.full_name
          ).then((ghCommentId) => {
            if (ghCommentId && newComment) {
              adminClient
                .from('task_comments')
                .update({ github_comment_id: ghCommentId })
                .eq('id', (newComment as any).id)
                .then(() => {})
            }
          })
        })
    }

    return Response.json(newComment, { status: 201 })
  } catch (err: any) {
    console.error('=== POST CATCH FATAL ===', err)
    return Response.json({ error: err.message, stack: err.stack }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const { workspaceId, taskId } = await params
    const url = new URL(request.url)
    const commentId = url.searchParams.get('commentId')

    if (!commentId) {
      return Response.json({ error: 'commentId is required' }, { status: 400 })
    }

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // Check if the comment belongs to the user
    const { data: comment } = await adminClient
      .from('task_comments')
      .select('user_id')
      .eq('id', commentId)
      .eq('workspace_id', workspaceId)
      .eq('task_id', taskId)
      .single()

    if (!comment) return Response.json({ error: 'Comment not found' }, { status: 404 })

    if (comment.user_id !== supabaseUserId) {
      return Response.json({ error: 'Forbidden: You can only delete your own comments' }, { status: 403 })
    }

    const { error } = await adminClient
      .from('task_comments')
      .delete()
      .eq('id', commentId)

    if (error) {
      console.error('[TASK_COMMENTS_DELETE]', error)
      return Response.json({ error: error.message }, { status: 500 })
    }

    return Response.json({ success: true }, { status: 200 })
  } catch (err: any) {
    console.error('[TASK_COMMENTS_DELETE] Exception:', err)
    return Response.json({ error: err.message }, { status: 500 })
  }
}
