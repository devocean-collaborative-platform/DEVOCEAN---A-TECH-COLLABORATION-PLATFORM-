'use client'

import { useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useTeamStore } from '@/store/useTeamStore'
import type { ThreadReply } from '@/types/message.types'
import type { Database } from '@/lib/supabase/types'

type ReplyRow = Database['public']['Tables']['thread_replies']['Row']

interface UseThreadRepliesOptions {
  threadId: string | null | undefined
}

export function useThreadReplies({ threadId }: UseThreadRepliesOptions) {
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    if (!threadId) return

    const supabase = createClient()
    const channelName = `thread-replies:${threadId}`

    // 1. Initial Fetch
    const fetchHistory = async () => {
      try {
        const { data, error, count } = await supabase
          .from('thread_replies')
          .select('*, sender:sender_id(id, full_name, avatar_url)', { count: 'exact' })
          .eq('thread_id', threadId)
          .order('created_at', { ascending: false })
          .limit(100)

        if (error) throw error

        // 1.1 Sync the actual count to the thread in the store for accuracy
        if (typeof count === 'number') {
          const activeWorkspaceId = useTeamStore.getState().activeWorkspaceId
          if (activeWorkspaceId) {
            useTeamStore.getState().updateThread(activeWorkspaceId, threadId, { reply_count: count })
          }
        }
        
        // Reverse to get chronological order (ASC)
        const replies: ThreadReply[] = ((data as any) || []).reverse().map((row: any) => {
          let rawSender = row.sender
          if (Array.isArray(rawSender)) rawSender = rawSender[0]

          // Try to resolve from store if join failed
          if (!rawSender) {
            const state = useTeamStore.getState()
            const workspaceId = state.activeWorkspaceId
            const members = workspaceId ? state.members[workspaceId] : []
            const memberMatch = members?.find(m => m.user_id === row.sender_id)
            if (memberMatch) {
              rawSender = {
                id: memberMatch.user_id,
                full_name: memberMatch.user?.full_name,
                avatar_url: memberMatch.user?.avatar_url
              }
            }
          }

          return {
            id: row.id,
            thread_id: row.thread_id,
            sender_id: row.sender_id,
            content: row.content,
            is_deleted: row.is_deleted ?? false,
            created_at: row.created_at ?? new Date().toISOString(),
            sender: rawSender || { 
              id: row.sender_id, 
              full_name: 'Unknown Developer', 
              avatar_url: null 
            }
          }
        })

        useTeamStore.getState().setThreadReplies(threadId, replies)
      } catch (err) {
        console.error(`[useThreadReplies] Failed to fetch history for ${threadId}:`, err)
      }
    }

    void fetchHistory()

    // 2. Realtime Subscriptions
    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    // 2.1 Thread Replies & Count Sync
    const channel = supabase
      .channel(channelName)
      // Listen for new replies
      .on<ReplyRow>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'thread_replies',
          filter: `thread_id=eq.${threadId}`,
        },
        async (payload) => {
          const row = payload.new
          
          // Hardened Sender Resolution: Always try to get profile if not in store
          const state = useTeamStore.getState()
          const workspaceId = state.activeWorkspaceId
          const members = workspaceId ? state.members[workspaceId] : []
          const memberMatch = members?.find(m => m.user_id === row.sender_id)

          let senderInfo = memberMatch ? {
            id: memberMatch.user_id,
            full_name: memberMatch.user?.full_name,
            avatar_url: memberMatch.user?.avatar_url
          } : null

          // Explicit fetch fallback to eliminate "Unknown"
          if (!senderInfo) {
            const { data: userData } = await supabase
              .from('users')
              .select('id, full_name, avatar_url')
              .eq('id', row.sender_id)
              .maybeSingle()
            
            if (userData) {
              senderInfo = userData as any
            }
          }

          const reply: ThreadReply = {
            id: row.id,
            thread_id: row.thread_id,
            sender_id: row.sender_id,
            content: row.content,
            is_deleted: row.is_deleted ?? false,
            created_at: row.created_at ?? new Date().toISOString(),
            sender: senderInfo || { id: row.sender_id, full_name: 'Unknown Developer', avatar_url: null }
          }

          useTeamStore.getState().addThreadReply(threadId, reply)
        }
      )
      // Listen for deleted replies
      .on<ReplyRow>(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'thread_replies',
          filter: `thread_id=eq.${threadId}`,
        },
        (payload) => {
          if (payload.old.id) {
            useTeamStore.getState().deleteThreadReply(threadId, payload.old.id)
          }
        }
      )
      // 2.2 Server-side Count Sync: Listen for thread metadata changes (like reply_count)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'discussion_threads',
          filter: `id=eq.${threadId}`,
        },
        (payload) => {
          const updatedThread = payload.new as any
          if (typeof updatedThread.reply_count === 'number') {
            const state = useTeamStore.getState()
            if (state.activeWorkspaceId) {
              state.updateThread(state.activeWorkspaceId, threadId, { 
                reply_count: updatedThread.reply_count 
              })
            }
          }
        }
      )
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED')
      })

    channelRef.current = channel

    return () => {
      setIsConnected(false)
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [threadId])

  return { isConnected }
}

