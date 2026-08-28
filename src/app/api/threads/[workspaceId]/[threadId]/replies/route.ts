import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse, checkAccountStatus } from '@/lib/auth'
import type { NextRequest } from 'next/server'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; threadId: string }> }
) {
  try {
    const { workspaceId, threadId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // Enforce account security verification for ban/suspension
    const accountStatusResponse = await checkAccountStatus(clerkId)
    if (accountStatusResponse) return accountStatusResponse

    const body = await request.json()
    const { content } = body

    if (!content || content.length > 2000) {
      return Response.json({ error: 'Invalid content length' }, { status: 400 })
    }

    const adminClient = await createAdminClient()

    // 1. Resolve Clerk userId -> internal users.id
    const { data: userRow } = await adminClient
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (!userRow) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // 2. Verify thread exists and belongs to workspace
    const { data: thread } = await adminClient
      .from('discussion_threads')
      .select('id')
      .eq('id', threadId)
      .eq('workspace_id', workspaceId)
      .single()

    if (!thread) {
      return Response.json({ error: 'Thread not found' }, { status: 404 })
    }

    // 3. Insert reply
    const { data: newReply, error: replyError } = await adminClient
      .from('thread_replies')
      .insert({
        thread_id: threadId,
        sender_id: userRow.id,
        content: content,
        is_deleted: false
      } as never)
      .select('*, sender:sender_id(id, full_name, avatar_url)')
      .single()

    if (replyError) {
      console.error('[threads/replies] Insert error:', replyError)
      return Response.json({ error: replyError.message }, { status: 500 })
    }

    // 4. Note: Reply count is automatically handled by the 'trg_thread_reply_count' trigger in the database.

    return Response.json(newReply, { status: 201 })
  } catch (err) {
    console.error('[threads/replies] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; threadId: string }> }
) {
  try {
    const { workspaceId, threadId } = await params
    const replyId = new URL(request.url).searchParams.get('replyId')
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()
    if (!replyId) return Response.json({ error: 'Reply id is required' }, { status: 400 })
    const supabaseUserId = await (await createAdminClient()).from('users').select('id').eq('clerk_id', clerkId).single()
    if (!supabaseUserId.data) return Response.json({ error: 'User not found' }, { status: 404 })
    const adminClient = await createAdminClient()
    const { data: member } = await adminClient.from('workspace_members').select('role').eq('workspace_id', workspaceId).eq('user_id', supabaseUserId.data.id).eq('status', 'active').maybeSingle()
    if (!member) return Response.json({ error: 'Forbidden' }, { status: 403 })
    const { data: reply } = await adminClient.from('thread_replies').select('id, sender_id').eq('id', replyId).eq('thread_id', threadId).maybeSingle()
    if (!reply) return Response.json({ error: 'Reply not found' }, { status: 404 })
    if (reply.sender_id !== supabaseUserId.data.id && member.role !== 'owner' && member.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 })
    const { error } = await adminClient.from('thread_replies').update({ is_deleted: true, content: '[deleted]' } as never).eq('id', replyId).eq('thread_id', threadId)
    if (error) return Response.json({ error: 'Unable to delete reply' }, { status: 500 })
    return Response.json({ success: true })
  } catch { return Response.json({ error: 'Internal server error' }, { status: 500 }) }
}
