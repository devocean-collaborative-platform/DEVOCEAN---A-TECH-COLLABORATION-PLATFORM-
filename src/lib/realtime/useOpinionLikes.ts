// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/useOpinionLikes.ts
//
// Subscribes to `opinion_likes` table for a specific opinion.
// On INSERT/DELETE, fires typed callbacks so the UI can update like count
// and the "liked by current user" flag without a full refetch.
//
// Also subscribes to `opinions` UPDATE events on the same channel to sync
// the denormalized `like_count` and `comment_count` columns if another
// service (e.g. a DB trigger) updates them.
//
// Channel: opinion-likes:{opinionId}
// Filter:  opinion_id=eq.{opinionId}
// Events:
//   opinion_likes INSERT → user liked
//   opinion_likes DELETE → user unliked
//   opinions      UPDATE → synced counters from DB triggers
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useEffect, useRef } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import type { OpinionLike } from '@/types/opinion.types'
import type { Database } from '@/lib/supabase/types'

// ─── DB Row types ─────────────────────────────────────────────────────────────

type OpinionLikeRow = Database['public']['Tables']['opinion_likes']['Row']
type OpinionRow = Database['public']['Tables']['opinions']['Row']

// ─── Counters snapshot (from opinion UPDATE) ──────────────────────────────────

export interface OpinionCounters {
  like_count: number
  comment_count: number
}

// ─── Map DB row → domain type ─────────────────────────────────────────────────

function toOpinionLike(row: OpinionLikeRow): OpinionLike {
  return {
    id: row.id,
    opinion_id: row.opinion_id,
    user_id: row.user_id,
    created_at: row.created_at ?? new Date().toISOString(),
  }
}

// ─── Hook Options ─────────────────────────────────────────────────────────────

interface UseOpinionLikesOptions {
  /** The opinion ID to watch. Pass null/undefined to skip. */
  opinionId: string | null | undefined
  /** Current user's Supabase UUID — used to detect self-like/unlike events. */
  currentUserId: string | null | undefined
  /**
   * Called when any user likes this opinion.
   * @param like - the full like record
   * @param isSelf - true if the current user triggered this event
   */
  onLikeAdded: (like: OpinionLike, isSelf: boolean) => void
  /**
   * Called when any user removes their like.
   * @param userId - who unliked
   * @param isSelf - true if the current user triggered this event
   */
  onLikeRemoved: (userId: string, isSelf: boolean) => void
  /**
   * Called when the DB trigger updates the denormalized counters on `opinions`.
   * Use this to sync the authoritative count from the database.
   */
  onCountersUpdated?: (counters: OpinionCounters) => void
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useOpinionLikes({
  opinionId,
  currentUserId,
  onLikeAdded,
  onLikeRemoved,
  onCountersUpdated,
}: UseOpinionLikesOptions): void {
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    if (!opinionId) return

    const supabase = createClient()
    const channelName = `opinion-likes:${opinionId}`

    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    const channel = supabase
      .channel(channelName)

      // ── INSERT: someone liked this opinion ──────────────────────────────────
      .on<OpinionLikeRow>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'opinion_likes',
          filter: `opinion_id=eq.${opinionId}`,
        },
        (payload) => {
          const like = toOpinionLike(payload.new)
          const isSelf = like.user_id === currentUserId
          onLikeAdded(like, isSelf)
        },
      )

      // ── DELETE: someone unliked this opinion ────────────────────────────────
      .on<OpinionLikeRow>(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'opinion_likes',
          filter: `opinion_id=eq.${opinionId}`,
        },
        (payload) => {
          const userId = payload.old.user_id ?? ''
          const isSelf = userId === currentUserId
          onLikeRemoved(userId, isSelf)
        },
      )

      // ── UPDATE on opinions: sync denormalized counters from DB triggers ──────
      .on<OpinionRow>(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'opinions',
          filter: `id=eq.${opinionId}`,
        },
        (payload) => {
          if (onCountersUpdated) {
            const counters: OpinionCounters = {
              like_count: payload.new.like_count ?? 0,
              comment_count: payload.new.comment_count ?? 0,
            }
            onCountersUpdated(counters)
          }
        },
      )

      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.error(
            `[useOpinionLikes] Realtime channel error for opinion ${opinionId}`,
          )
        }
      })

    channelRef.current = channel

    return () => {
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [opinionId, currentUserId, onLikeAdded, onLikeRemoved, onCountersUpdated])
}

