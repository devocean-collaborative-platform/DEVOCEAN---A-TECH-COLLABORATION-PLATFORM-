// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/useTeamChat.ts  (v4 — singleton client, no connection leaks)
//
// KEY FIX: Replaced dedicated createClient() calls from '@supabase/supabase-js'
// with the shared singleton from '@/lib/supabase/client'. All channels now
// multiplex over the same WebSocket instead of one per hook mount/reconnect.
//
// Auth: Clerk JWT is injected via supabase.realtime.setAuth(token) on the
// shared client — no need to create a new client per workspace.
//
// Reconnect: On CHANNEL_ERROR/TIMED_OUT, we remove the old channel and create
// a NEW CHANNEL on the same shared client — NOT a new client instance.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useEffect, useRef, useCallback, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@clerk/nextjs'
import { useTeamStore } from '@/store/useTeamStore'
import { decryptMessage } from '@/lib/encryption/crypto'
import type { DecryptedMessage, TypingUser } from '@/types/message.types'
import type { Database } from '@/lib/supabase/types'

// ─── DB Row types ─────────────────────────────────────────────────────────────

type MessageRow = Database['public']['Tables']['messages']['Row'] & {
  is_system_message?: boolean | null
}

interface ReactionRow {
  id: string
  message_id: string
  user_id: string
  emoji: string
  created_at: string | null
}

// ─── Broadcast payload shape ──────────────────────────────────────────────────

interface TypingPayload {
  user_id: string
  name: string
  avatar_url?: string | null
  is_typing?: boolean
}

// ─── Map MessageRow → DecryptedMessage (pre-decryption stub) ──────────────────

function toDecryptedMessage(row: MessageRow, decryptedContent: string | null): DecryptedMessage {
  // Resolve sender info from the store if possible
  const members = useTeamStore.getState().members[row.workspace_id] || []
  const senderMember = members.find(m => m.user_id === row.sender_id)

  // Resolve reply_to from the store so the quoted preview renders immediately
  // for ALL members (not just the sender who already has it in local state).
  let reply_to: DecryptedMessage['reply_to'] | null = null
  if (row.reply_to_id) {
    const allMessages = useTeamStore.getState().messages[row.workspace_id] || []
    const parentMsg = allMessages.find(m => m.id === row.reply_to_id)
    if (parentMsg) {
      reply_to = {
        id: parentMsg.id,
        sender_id: parentMsg.sender_id,
        content: parentMsg.content,
        decryptedContent: parentMsg.decryptedContent,
        is_encrypted: parentMsg.is_encrypted,
        sender: parentMsg.sender,
      }
    }
  }
  
  return {
    id: row.id,
    workspace_id: row.workspace_id,
    sender_id: row.sender_id,
    content: row.content,
    is_encrypted: row.is_encrypted ?? false,
    reply_to_id: row.reply_to_id ?? null,
    reply_to: reply_to ?? undefined,
    link_url: row.link_url ?? null,
    link_type: (row.link_type as DecryptedMessage['link_type']) ?? null,
    message_type: (row as any).message_type || 'text',
    attachment_url: (row as any).attachment_url ?? null,
    attachment_name: (row as any).attachment_name ?? null,
    attachment_size: (row as any).attachment_size ?? null,
    attachment_mime_type: (row as any).attachment_mime_type ?? null,
    is_pinned: row.is_pinned ?? false,
    is_deleted: row.is_deleted ?? false,
    created_at: row.created_at ?? new Date().toISOString(),
    decryptedContent,
    sender: {
      id: row.sender_id,
      full_name: senderMember?.user?.full_name || 'Loading…',
      avatar_url: senderMember?.user?.avatar_url || null,
    },
  }
}

// ─── Hook Options ─────────────────────────────────────────────────────────────

interface UseTeamChatOptions {
  workspaceId: string | null | undefined
  currentUserId: string | null | undefined
  teamKey: CryptoKey | null
}

// ─── Hook Return ──────────────────────────────────────────────────────────────

interface UseTeamChatReturn {
  isConnected: boolean
  sendTypingIndicator: (payload: { name: string; avatar_url?: string | null; is_typing?: boolean } | string) => void
  broadcastMessage: (row: MessageRow) => void
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTeamChat({
  workspaceId,
  currentUserId,
  teamKey,
}: UseTeamChatOptions): UseTeamChatReturn {
  const { getToken } = useAuth()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  // Keep teamKey in a ref so the subscription effect can read the latest
  // key without being re-subscribed every time it changes (key arrives async).
  const teamKeyRef = useRef(teamKey)
  useEffect(() => {
    teamKeyRef.current = teamKey
  })

  // Queue of messages waiting for a key to arrive
  const pendingDecryptionQueue = useRef<
    Array<{ row: MessageRow; messageId: string }>
  >([])

  // Track message IDs belonging to this workspace so we can filter
  // reaction events client-side (message_reactions has no workspace_id column)
  const workspaceMessageIds = useRef<Set<string>>(new Set())

  // ── Process a single incoming message row ─────────────────────────────────
  // Uses getState() so it can be called from inside event handlers without
  // needing to close over hook-subscribed store actions.

  const processMessage = useCallback(
    async (row: MessageRow, key: CryptoKey | null): Promise<void> => {
      try {
        console.log(`[DEVOCEAN] 📩 Real-time message received: ${row.id}`);
        const { appendMessage } = useTeamStore.getState();

        // Register this message ID so reaction events can be filtered
        // AND to avoid duplicates from dual streams (Broadcast + Postgres)
        if (workspaceMessageIds.current.has(row.id)) {
          console.log(`[DEVOCEAN] ⏩ Skipping duplicate message: ${row.id}`);
          return;
        }
        workspaceMessageIds.current.add(row.id);

        if (row.is_system_message || !row.is_encrypted) {
          appendMessage(row.workspace_id, toDecryptedMessage(row, row.content));
          return;
        }

        if (!key) {
          console.warn('[DEVOCEAN] 🔑 Message received but team key is not yet derived. Queuing...');
          appendMessage(row.workspace_id, toDecryptedMessage(row, null));
          pendingDecryptionQueue.current.push({ row, messageId: row.id });
          return;
        }

        const plaintext = await decryptMessage(row.content, key);
        appendMessage(row.workspace_id, toDecryptedMessage(row, plaintext));
      } catch (err) {
        console.error('[DEVOCEAN] ❌ Failed to process real-time message:', err);
        // Fallback: append the message with its raw content if decryption fails
        const { appendMessage } = useTeamStore.getState();
        appendMessage(row.workspace_id, toDecryptedMessage(row, row.content));
      }
    },
    // processMessage only uses getState() — no hook deps needed
    [],
  )


  // ── When teamKey arrives: flush the pending queue ─────────────────────────

  useEffect(() => {
    if (!teamKey || !workspaceId || pendingDecryptionQueue.current.length === 0) return

    const queue = [...pendingDecryptionQueue.current]
    pendingDecryptionQueue.current = []

    const decryptAll = async (): Promise<void> => {
      const { updateMessage } = useTeamStore.getState()
      for (const { row, messageId } of queue) {
        const plaintext = await decryptMessage(row.content, teamKey)
        updateMessage(workspaceId, messageId, { decryptedContent: plaintext })
      }
    }

    void decryptAll()
  }, [teamKey, workspaceId])

  // ── Realtime subscription ─────────────────────────────────────────────────
  // Re-subscribes only when workspaceId or currentUserId changes.
  // teamKey is read from teamKeyRef to avoid unnecessary re-subscriptions.

  useEffect(() => {
    if (!workspaceId) return

    // Reset tracked message IDs when workspace changes
    workspaceMessageIds.current = new Set()

    let isSubscribed = true
    const channelName = `team-chat:${workspaceId}`
    const supabase = createClient()

    // Track timers to prevent leaks
    const timers = {
      heartbeat: null as NodeJS.Timeout | null,
      reconnect: null as NodeJS.Timeout | null
    }

    const clearTimers = () => {
      if (timers.heartbeat) clearInterval(timers.heartbeat)
      if (timers.reconnect) clearTimeout(timers.reconnect)
      timers.heartbeat = null
      timers.reconnect = null
    }

    let isConnecting = false
    let retryCount = 0

    const setupRealtime = async () => {
      if (!isSubscribed || isConnecting) return
      isConnecting = true
      
      clearTimers()

      // 1. Get the latest Clerk JWT and set it on the SHARED client's realtime
      try {
        const token = await getToken({ template: 'supabase' })
        if (!token) {
          console.warn('[DEVOCEAN] No auth token available (or template missing), retrying in 5s...')
          isConnecting = false
          if (isSubscribed) timers.reconnect = setTimeout(setupRealtime, 5000)
          return
        }
        // ✅ Authenticate the shared realtime connection — NOT a new client
        await supabase.realtime.setAuth(token)
      } catch (e) {
        console.error('[DEVOCEAN] Clerk JWT Template "supabase" is missing. Please create it in your Clerk Dashboard > JWT Templates.')
        isConnecting = false
        return
      }

      if (!isSubscribed) {
        isConnecting = false
        return
      }

      // Cleanup the old channel before creating a new one
      if (channelRef.current) {
        try {
          await supabase.removeChannel(channelRef.current)
        } catch (e) {}
        channelRef.current = null
      }

      // 2. Create channel on the SHARED client (multiplexed over existing WebSocket)
      const channel = supabase
        .channel(channelName, {
          config: {
            broadcast: { self: false },
            presence: { key: currentUserId || 'anonymous' }
          }
        })

        // ── 0. Broadcast message (Real-time speed fallback) ──────────────────────
        .on('broadcast', { event: 'new_message' }, (payload: any) => {
          if (payload.payload && payload.payload.sender_id !== currentUserId) {
             console.log('[DEVOCEAN] 🚀 Instant message received via Broadcast');
             void processMessage(payload.payload, teamKeyRef.current);
          }
        })

        // ── 1. New message ──────────────────────────────────────────────────────
        .on<MessageRow>(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `workspace_id=eq.${workspaceId}`,
          },
          (payload: any) => {
            void processMessage(payload.new, teamKeyRef.current)
          },
        )

        // ── 2. Message update (soft-delete, pin, edit) ──────────────────────────
        .on<MessageRow>(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'messages',
            filter: `workspace_id=eq.${workspaceId}`,
          },
          (payload: any) => {
            const { id, is_deleted, is_pinned } = payload.new
            useTeamStore.getState().updateMessage(workspaceId, id, {
              is_deleted: is_deleted ?? false,
              is_pinned: is_pinned ?? false,
            })
          },
        )

        // ── 3. Message hard-delete ──────────────────────────────────────────────
        .on<MessageRow>(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'messages',
            filter: `workspace_id=eq.${workspaceId}`,
          },
          (payload: any) => {
            if (payload.old.id) {
              useTeamStore.getState().deleteMessage(workspaceId, payload.old.id)
            }
          },
        )

        // ── 4. Reaction added ───────────────────────────────────────────────────
        .on<ReactionRow>(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'message_reactions',
          },
          (payload: any) => {
            const r = payload.new
            const messages = useTeamStore.getState().messages[workspaceId] || []
            const messageExists = messages.some(m => m.id === r.message_id)
            if (!messageExists && !workspaceMessageIds.current.has(r.message_id)) return
            useTeamStore.getState().addReaction(r.message_id, {
              id: r.id,
              message_id: r.message_id,
              user_id: r.user_id,
              emoji: r.emoji,
              created_at: r.created_at ?? new Date().toISOString(),
            })
          },
        )

        // ── 5. Reaction removed ─────────────────────────────────────────────────
        .on<ReactionRow>(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'message_reactions',
          },
          (payload: any) => {
            if (payload.old.message_id && payload.old.id) {
              const messages = useTeamStore.getState().messages[workspaceId] || []
              const messageExists = messages.some(m => m.id === payload.old.message_id)
              if (!messageExists && !workspaceMessageIds.current.has(payload.old.message_id)) return
              useTeamStore.getState().removeReaction(payload.old.message_id, payload.old.id)
            }
          },
        )

        // ── 5b. Shared Links update ──────────────────────────────────────────────
        .on<Database['public']['Tables']['shared_links']['Row']>(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'shared_links',
            filter: `workspace_id=eq.${workspaceId}`,
          },
          (payload: any) => {
            const l = payload.new
            useTeamStore.getState().addSharedLink(workspaceId, {
              id: l.id,
              workspace_id: l.workspace_id,
              shared_by: l.shared_by,
              message_id: l.message_id ?? null,
              url: l.url,
              title: l.title ?? null,
              link_type: (l.link_type as any) ?? null,
              created_at: l.created_at ?? new Date().toISOString()
            })
          }
        )

        // ── 5c. Discussion Threads update ──────────────────────────────────────────
        .on<Database['public']['Tables']['discussion_threads']['Row']>(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'discussion_threads',
            filter: `workspace_id=eq.${workspaceId}`,
          },
          (payload: any) => {
            const t = payload.new
            useTeamStore.getState().updateThread(workspaceId, t.id, {
              title: t.title,
              is_resolved: t.is_resolved,
              reply_count: t.reply_count,
              resolved_at: t.resolved_at
            })
          }
        )

        // ── 5d. New Discussion Thread ──────────────────────────────────────────────
        .on<Database['public']['Tables']['discussion_threads']['Row']>(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'discussion_threads',
            filter: `workspace_id=eq.${workspaceId}`,
          },
          (payload: any) => {
            const t = payload.new
            const threads = useTeamStore.getState().threads[workspaceId] || []
            if (!threads.find(existing => existing.id === t.id)) {
               useTeamStore.getState().setThreads(workspaceId, [t as any, ...threads])
            }
          }
        )

        // ── 6. Typing broadcast ─────────────────────────────────────────────────
        .on<TypingPayload>('broadcast', { event: 'typing' }, (payload: any) => {
          if (!payload.payload || payload.payload.user_id === currentUserId) return

          if (payload.payload.is_typing === false) {
            useTeamStore.getState().removeTypingUser(workspaceId, payload.payload.user_id)
            return
          }

          const typingUser: TypingUser = {
            user_id: payload.payload.user_id,
            name: payload.payload.name,
            avatar_url: payload.payload.avatar_url ?? null,
          }
          useTeamStore.getState().addTypingUser(workspaceId, typingUser)
        })

        // ── 7. Presence sync ────────────────────────────────────────────────────
        .on('presence', { event: 'sync' }, () => {
          if (channel) {
            const newState = channel.presenceState()
            const onlineUserIds = Object.keys(newState)
            useTeamStore.getState().setOnlineUsers(workspaceId, onlineUserIds)
          }
        })

        .subscribe((status: any, err: any) => {
          setIsConnected(status === 'SUBSCRIBED')
          if (status === 'SUBSCRIBED') {
            retryCount = 0 // Reset on success
            console.log(`[useTeamChat] ✅ Subscribed to messages for workspace ${workspaceId}`)
            if (currentUserId && channel) {
              channel.track({ online_at: new Date().toISOString() })
            }
          }
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.warn(
              `[useTeamChat] ⚠️ ${status} for workspace ${workspaceId}:`,
              err || 'Check RLS and supabase_realtime publication'
            )
            // ✅ Remove the broken channel and create a fresh one on the SAME client
            if (isSubscribed && channelRef.current) {
              void supabase.removeChannel(channelRef.current).then(() => {
                channelRef.current = null
                if (isSubscribed) {
                  retryCount++
                  const delay = Math.min(3000 * Math.pow(1.5, retryCount), 30000)
                  console.log(`[useTeamChat] Attempting channel reconnect on shared client in ${delay}ms... (Attempt ${retryCount})`)
                  timers.reconnect = setTimeout(() => { if (isSubscribed) setupRealtime() }, delay)
                }
              })
            }
          }
          if (status === 'CLOSED') {
            console.warn(`[useTeamChat] 🔴 Channel closed for workspace ${workspaceId}`)
          }
        })

      channelRef.current = channel
      isConnecting = false

      // Heartbeat & Token Refresh — refresh auth token only, no new client
      timers.heartbeat = setInterval(async () => {
        if (!isSubscribed) return
        
        try {
          // Refresh Auth Token to prevent expiry
          const newToken = await getToken({ template: 'supabase' })
          if (newToken) {
            // ✅ Update auth on the SHARED client's realtime connection
            void supabase.realtime.setAuth(newToken)
          }

          // Check channel state and reconnect if dropped silently
          if (channel && channel.state) {
            const state = channel.state
            if (state !== 'joined' && state !== 'joining') {
              console.warn(`[useTeamChat] Heartbeat detected stale state (${state}), reconnecting channel...`)
              void supabase.removeChannel(channel).then(() => {
                channelRef.current = null
                if (isSubscribed) setupRealtime()
              })
            }
          }
        } catch (e) {
          console.warn('[useTeamChat] Heartbeat interval error', e)
        }
      }, 30000) // Every 30 seconds
    }

    setupRealtime()

    return () => {
      isSubscribed = false
      setIsConnected(false)
      clearTimers()
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
    // Store actions accessed via getState() — intentionally omitted from deps.
    // teamKey accessed via teamKeyRef — intentionally omitted from deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, currentUserId, processMessage])

  // ── Expose typing indicator sender ────────────────────────────────────────

  const sendTypingIndicator = useCallback(
    (input: { name: string; avatar_url?: string | null; is_typing?: boolean } | string) => {
      if (!channelRef.current || !currentUserId || !workspaceId) return

      const payload: TypingPayload = typeof input === 'string'
        ? { user_id: currentUserId, name: input, is_typing: !!input }
        : {
            user_id: currentUserId,
            name: input.name,
            avatar_url: input.avatar_url,
            is_typing: input.is_typing,
          }

      if (typeof input !== 'string' && input.is_typing === false) {
        useTeamStore.getState().removeTypingUser(workspaceId, currentUserId)
      }

      void channelRef.current.send({
        type: 'broadcast',
        event: 'typing',
        payload,
      })
    },
    [currentUserId, workspaceId],
  )

  const broadcastMessage = useCallback(
    (row: MessageRow) => {
      if (!channelRef.current) return
      void channelRef.current.send({
        type: 'broadcast',
        event: 'new_message',
        payload: row
      })
    },
    []
  )

  return { isConnected, sendTypingIndicator, broadcastMessage }
}
