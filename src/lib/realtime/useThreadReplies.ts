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
        const { data, error } = await supabase
          .from('thread_replies')
          .select('*, sender:sender_id(id, full_name, avatar_url)')
          .eq('thread_id', threadId)
          .order('created_at', { ascending: false })
          .limit(60)

        if (error) throw error
        
        // Reverse to get chronological order (ASC)
        const replies: ThreadReply[] = ((data as any) || []).reverse().map((row: any) => ({
          id: row.id,
          thread_id: row.thread_id,
          sender_id: row.sender_id,
          content: row.content,
          is_deleted: row.is_deleted ?? false,
          created_at: row.created_at ?? new Date().toISOString(),
          sender: row.sender ? {
            id: row.sender.id,
            full_name: row.sender.full_name,
            avatar_url: row.sender.avatar_url
          } : { id: row.sender_id, full_name: 'Unknown', avatar_url: null }
        }))

        useTeamStore.getState().setThreadReplies(threadId, replies)
      } catch (err) {
        console.error(`[useThreadReplies] Failed to fetch history for ${threadId}:`, err)
      }
    }

    void fetchHistory()

    // 2. Realtime Subscription
    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    const channel = supabase
      .channel(channelName)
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
          // We need sender info too. In a real-world scenario, we'd fetch it or 
          // it would be included in the broadcast. For now, we'll fetch sender
          // if it's missing in the store.
          
          const { data: sender } = await supabase
            .from('users')
            .select('id, full_name, avatar_url')
            .eq('id', row.sender_id)
            .single()

          const reply: ThreadReply = {
            id: row.id,
            thread_id: row.thread_id,
            sender_id: row.sender_id,
            content: row.content,
            is_deleted: row.is_deleted ?? false,
            created_at: row.created_at ?? new Date().toISOString(),
            // @ts-ignore - store expects joined sender info usually
            sender: sender || { id: row.sender_id, full_name: 'Unknown', avatar_url: null }
          }

          useTeamStore.getState().addThreadReply(threadId, reply)
        }
      )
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
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED')
        if (status === 'CHANNEL_ERROR') {
          console.error(`[useThreadReplies] Channel error for thread ${threadId}`)
        }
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

