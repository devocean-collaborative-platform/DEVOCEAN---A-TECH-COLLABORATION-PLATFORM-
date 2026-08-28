'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/auth'

export async function sendMessageAction(
  workspaceId: string, 
  content: string, 
  options: {
    message_type?: string;
    attachment_url?: string;
    attachment_name?: string;
    attachment_mime_type?: string;
    attachment_size?: number;
    link_url?: string;
    link_type?: string;
    reply_to_id?: string;
  } = {}
) {
  try {
    const authUser = await requireAuth()
    const admin = await createAdminClient()

    // 1. Resolve User (UUID & Data)
    const { data: dbUser, error: userError } = await admin
      .from('users')
      .select('id, clerk_id')
      .eq('clerk_id', authUser.clerk_id)
      .single()

    if (userError || !dbUser) {
      console.error('User lookup failed:', userError)
      throw new Error(`Profile not found. Please log out and in again.`)
    }

    // 2. VERIFY MEMBERSHIP
    // We only check by dbUser.id (UUID) because the foreign key constraint 
    // prevents clerk_ids (strings) from existing in this column anyway.
    const { data: membership, error: memberError } = await admin
      .from('workspace_members')
      .select('id, status')
      .eq('workspace_id', workspaceId)
      .eq('user_id', dbUser.id)
      .in('status', ['active', 'joined'])
      .maybeSingle()

    if (memberError) {
      console.error('[sendMessageAction] Membership check failed:', memberError)
      throw new Error(`Membership check failed: ${memberError.message}`)
    }
    
    if (!membership) {
      throw new Error('Access Denied: You are not an active member of this team.')
    }

    // 3. ATTEMPT INSERT
    // Code-review requests are encrypted JSON messages. The current messages
    // constraint does not include a `code_review` value, so persist them as
    // text; the encrypted payload marker drives review-card rendering.
    const safeOptions = {
      ...options,
      ...(options.message_type === 'code_review' ? { message_type: 'text' } : {})
    }
    const payload = {
      workspace_id: workspaceId,
      sender_id: dbUser.id,
      content: content,
      is_encrypted: true,
      ...safeOptions
    }

    const { data, error: insertError } = await admin
      .from('messages')
      .insert(payload as any)
      .select(`
        *,
        sender:users!sender_id ( id, full_name, avatar_url, username, subscription_tier, is_verified )
      `)
      .single()

    if (insertError) {
      console.error('Message delivery failed:', insertError)
      
      // Fallback: If it's a foreign key error, try with Clerk ID
      if (insertError.code === '23503') {
         const { data: retryData, error: retryError } = await admin
          .from('messages')
          .insert({ ...payload, sender_id: dbUser.clerk_id } as any)
          .select('*, sender:users!sender_id ( id, full_name, avatar_url, subscription_tier, is_verified )')
          .single()
          
          if (!retryError) return { success: true, message: retryData, messageId: retryData.id }
      }

      throw new Error(`Delivery failed: ${insertError.message} (Code: ${insertError.code})`)
    }

    return { success: true, message: data, messageId: data.id }
  } catch (err: any) {
    console.error('[sendMessageAction] error:', err)
    return { success: false, error: err.message }
  }
}

export async function toggleReactionAction(messageId: string, emoji: string) {
  try {
    const authUser = await requireAuth()
    const admin = await createAdminClient()

    // 1. Resolve User
    const { data: dbUser, error: userError } = await admin
      .from('users')
      .select('id')
      .eq('clerk_id', authUser.clerk_id)
      .single()

    if (userError || !dbUser) {
      throw new Error('User profile not found')
    }

    // 2. Fetch the message to get its workspace_id
    const { data: message } = await admin
      .from('messages')
      .select('workspace_id')
      .eq('id', messageId)
      .single()

    if (!message) {
      throw new Error('Message not found')
    }

    // 3. Check if this exact reaction already exists
    const { data: existingReaction } = await admin
      .from('message_reactions')
      .select('id')
      .eq('message_id', messageId)
      .eq('user_id', dbUser.id)
      .eq('emoji', emoji)
      .maybeSingle()

    let broadcastPayload: any = null

    if (existingReaction) {
      // Delete existing
      await admin
        .from('message_reactions')
        .delete()
        .eq('id', existingReaction.id)

      broadcastPayload = {
        action: 'removed',
        id: existingReaction.id,
        message_id: messageId
      }
    } else {
      // Insert new
      const { data: newReaction } = await admin
        .from('message_reactions')
        .insert({
          message_id: messageId,
          user_id: dbUser.id,
          emoji: emoji
        })
        .select('*')
        .single()

      broadcastPayload = {
        action: 'added',
        reaction: newReaction
      }
    }

    // 4. Manually broadcast the event to bypass RLS limitations on postgres_changes DELETE
    try {
      await new Promise((resolve) => {
        const channel = admin.channel(`workspace:${message.workspace_id}`)
        channel.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await channel.send({
              type: 'broadcast',
              event: 'reaction_toggled',
              payload: broadcastPayload
            })
            await admin.removeChannel(channel)
            resolve(true)
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            resolve(false)
          }
        })
      })
    } catch (broadcastErr) {
      console.warn('[toggleReactionAction] Broadcast failed:', broadcastErr)
    }

    // The browser relays this database-confirmed event through Socket.IO so
    // active workspace members see the reaction without waiting for refresh.
    return {
      success: true,
      removed: !!existingReaction,
      added: !existingReaction,
      workspaceId: message.workspace_id,
      event: broadcastPayload,
    }
  } catch (err: any) {
    console.error('[toggleReactionAction] error:', err)
    return { success: false, error: err.message }
  }
}



