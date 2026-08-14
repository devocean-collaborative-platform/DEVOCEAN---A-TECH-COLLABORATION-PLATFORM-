import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Route Params
// ─────────────────────────────────────────────────────────────────────────────

type Params = { params: Promise<{ workspaceId: string; messageId: string }> }

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/messages/[workspaceId]/[messageId]
// ─────────────────────────────────────────────────────────────────────────────

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    const { userId } = await auth()
    if (!userId) return unauthorizedResponse()
    
    // Resolve dynamic params safely
    const { workspaceId, messageId } = await params

    const adminClient = await createAdminClient()

    // 1. Resolve Clerk userId -> internal users.id (Bypass RLS context)
    const { data: userRow } = await adminClient
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (!userRow) return unauthorizedResponse()
    const internalUserId = userRow.id

    // 2. We use AdminClient to bypass RLS, so we MUST manually enforce security.
    // Ensure the message belongs to the workspace and the user.
    const { data: message, error: messageError } = await adminClient
      .from('messages')
      .select('id, sender_id, attachment_url')
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .single()

    if (messageError || !message) {
      console.warn(`[messages/delete] Message ${messageId} not found in workspace ${workspaceId}`)
      return new Response(JSON.stringify({ 
        error: 'Message not found', 
        message: 'The message does not exist or does not belong to this workspace.',
        code: 'MESSAGE_NOT_FOUND'
      }), { status: 404 })
    }

    if (message.sender_id !== internalUserId) {
      // 2.1 Check if the user is the workspace owner – they have authority to delete ANY message.
      const { data: membership } = await adminClient
        .from('workspace_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', internalUserId)
        .eq('status', 'active')
        .single()

      if (membership?.role !== 'owner' && membership?.role !== 'admin') {
        return new Response(JSON.stringify({ error: 'Forbidden', message: 'Only the sender, workspace owner, or workspace admin can delete this message.' }), { status: 403 })
      }
    }

    // 3. Delete the message physically
    const { error: deleteError } = await adminClient
      .from('messages')
      .delete()
      .eq('id', messageId)

    if (deleteError) {
      console.error('[messages/delete] Error:', deleteError)
      return new Response(JSON.stringify({ error: 'Failed to delete message' }), { status: 500 })
    }

    // 4. Delete attachment from Cloudflare R2 / S3 if it exists
    if (message.attachment_url) {
      if (message.attachment_url.includes('r2.cloudflarestorage.com') || message.attachment_url.includes('.r2.dev')) {
        try {
          const url = new URL(message.attachment_url)
          const key = url.pathname.startsWith('/') ? url.pathname.substring(1) : url.pathname
          
          const { getS3Client, BUCKET_NAME } = await import('@/utils/s3')
          const { DeleteObjectCommand } = await import('@aws-sdk/client-s3')
          
          const s3 = getS3Client()
          await s3.send(new DeleteObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key
          }))
          console.log(`[Attachment Cleanup] Deleted attachment from R2: ${key}`)
        } catch (err) {
          console.error('[Attachment Cleanup] Failed to delete attachment from R2:', err)
        }
      }
    }

    // 5. Broadcast deletion to other workspace members manually
    try {
      await new Promise((resolve) => {
        const channel = adminClient.channel(`workspace:${workspaceId}`)
        channel.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.send({
              type: 'broadcast',
              event: 'message_deleted',
              payload: { messageId }
            })
            await adminClient.removeChannel(channel)
            resolve(true)
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            resolve(false)
          }
        })
      })
    } catch (broadcastErr) {
      console.warn('[messages/delete] Broadcast failed:', broadcastErr)
    }

    return new Response(JSON.stringify({ success: true }), { status: 200 })
  } catch (error: any) {
    console.error('[messages/delete] Unhandled error:', error)
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/messages/[workspaceId]/[messageId]
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { userId } = await auth()
    if (!userId) return unauthorizedResponse()
    
    // Resolve dynamic params safely
    const { workspaceId, messageId } = await params

    // Extract the new encrypted content
    const body = await req.json()
    const { content } = body

    if (!content || typeof content !== 'string') {
      return new Response(JSON.stringify({ error: 'Missing content update' }), { status: 400 })
    }

    const adminClient = await createAdminClient()

    // 1. Resolve Clerk userId -> internal users.id
    const { data: userRow } = await adminClient
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (!userRow) return unauthorizedResponse()
    const internalUserId = userRow.id

    // 2. Validate membership & ownership
    const { data: message, error: messageError } = await adminClient
      .from('messages')
      .select('id, sender_id')
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .single()

    if (messageError || !message) {
      console.warn(`[messages/patch] Message ${messageId} not found in workspace ${workspaceId}`)
      return new Response(JSON.stringify({ 
        error: 'Message not found', 
        message: 'The message does not exist or does not belong to this workspace.',
        code: 'MESSAGE_NOT_FOUND'
      }), { status: 404 })
    }

    if (message.sender_id !== internalUserId) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403 })
    }

    // 3. Patch the message content and set is_edited
    const { error: patchError } = await adminClient
      .from('messages')
      .update({ 
        content: content,
        is_edited: true
      })
      .eq('id', messageId)

    if (patchError) {
      console.error('[messages/patch] Error:', patchError)
      return new Response(JSON.stringify({ error: 'Failed to update message' }), { status: 500 })
    }

    return new Response(JSON.stringify({ success: true, is_edited: true }), { status: 200 })
  } catch (error: any) {
    console.error('[messages/patch] Unhandled error:', error)
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), { status: 500 })
  }
}
