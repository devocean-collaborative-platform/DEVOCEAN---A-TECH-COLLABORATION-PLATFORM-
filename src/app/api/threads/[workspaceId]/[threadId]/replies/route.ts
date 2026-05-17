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
