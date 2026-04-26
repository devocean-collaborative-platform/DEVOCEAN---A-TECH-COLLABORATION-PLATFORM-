// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/useProjectLikes.ts
//
// Subscribes to the `project_likes` table for a specific project.
// On INSERT/DELETE, fires the provided callbacks to update local like state
// optimistically reflected in the UI.
//
// Channel: project-likes:{projectId}
// Filter:  project_id=eq.{projectId}
// Events:  INSERT (someone liked), DELETE (someone unliked)
//
// Note: This hook is intentionally stateless — it does NOT own the like count.
// State is managed by the consumer component (or a query cache like react-query)
// to maintain a single source of truth. The hook only bridges DB changes → UI.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useEffect, useRef } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import type { ProjectLike } from '@/types/project.types'
import type { Database } from '@/lib/supabase/types'

// ─── DB Row type ──────────────────────────────────────────────────────────────

type ProjectLikeRow = Database['public']['Tables']['project_likes']['Row']

// ─── Map DB row → domain type ─────────────────────────────────────────────────

function toProjectLike(row: ProjectLikeRow): ProjectLike {
  return {
    id: row.id,
    user_id: row.user_id,
    project_id: row.project_id,
    created_at: row.created_at ?? new Date().toISOString(),
  }
}

// ─── Hook Options ─────────────────────────────────────────────────────────────

interface UseProjectLikesOptions {
  /** The project ID to watch. Pass null/undefined to skip. */
  projectId: string | null | undefined
  /**
   * Called when a new like is inserted.
   * @param like - the full like record
   * @param delta - always +1; use this to increment your local count
   */
  onLikeAdded: (like: ProjectLike, delta: 1) => void
  /**
   * Called when a like is removed.
   * @param userId - the user who unliked (from payload.old)
   * @param delta - always -1; use this to decrement your local count
   */
  onLikeRemoved: (userId: string, delta: -1) => void
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useProjectLikes({
  projectId,
  onLikeAdded,
  onLikeRemoved,
}: UseProjectLikesOptions): void {
  const channelRef = useRef<RealtimeChannel | null>(null)

  useEffect(() => {
    if (!projectId) return

    const supabase = createClient()
    const channelName = `project-likes:${projectId}`

    if (channelRef.current) {
      void supabase.removeChannel(channelRef.current)
      channelRef.current = null
    }

    const channel = supabase
      .channel(channelName)

      // ── INSERT: someone liked this project ──────────────────────────────────
      .on<ProjectLikeRow>(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'project_likes',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const like = toProjectLike(payload.new)
          onLikeAdded(like, 1)
        },
      )

      // ── DELETE: someone unliked this project ────────────────────────────────
      .on<ProjectLikeRow>(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'project_likes',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          // payload.old contains the full row for DELETE events
          const userId = payload.old.user_id ?? ''
          onLikeRemoved(userId, -1)
        },
      )

      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.error(`[useProjectLikes] Realtime channel error for project ${projectId}`)
        }
      })

    channelRef.current = channel

    return () => {
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
    }
  }, [projectId, onLikeAdded, onLikeRemoved])
}

