// ─────────────────────────────────────────────────────────────────────────────
// hooks/useOptimisticLike.ts
//
// Optimistic like/unlike for projects (and extendable to opinions).
//
// Strategy:
//  1. Immediately flip isLiked + adjust likeCount in local state (optimistic)
//  2. Fire the API call in the background
//  3. If the API call fails → revert to the previous state + show error toast
//  4. If the API call succeeds → keep the optimistic state (no double-update)
//
// The hook is intentionally stateless w.r.t. the project list — it operates
// on a single (projectId, initialIsLiked, initialLikeCount) tuple so it can
// be used at the card level without owning the global list.
// ─────────────────────────────────────────────────────────────────────────────

'use client'

import { useState, useCallback, useRef } from 'react'
import { toast } from 'sonner'

// ─── API Response shape ───────────────────────────────────────────────────────

interface LikeApiResponse {
  liked: boolean
  like_count: number
}

// ─── Options ─────────────────────────────────────────────────────────────────

interface UseOptimisticLikeOptions {
  /** The project ID to like/unlike. */
  projectId: string
  /** Server-confirmed initial liked state for the current user. */
  initialIsLiked: boolean
  /** Server-confirmed initial like count. */
  initialLikeCount: number
  /**
   * Optional: called after a successful like/unlike with the confirmed state
   * from the server. Use to update a parent list or react-query cache.
   */
  onSuccess?: (projectId: string, isLiked: boolean, likeCount: number) => void
}

// ─── Return Type ──────────────────────────────────────────────────────────────

interface UseOptimisticLikeReturn {
  /** The current (optimistically updated) like count. */
  likeCount: number
  /** The current (optimistically updated) liked state for the current user. */
  isLiked: boolean
  /** Whether an API request is currently in-flight. */
  isPending: boolean
  /** Toggle like — safe to call repeatedly; debounced at the ref level. */
  toggleLike: () => void
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useOptimisticLike({
  projectId,
  initialIsLiked,
  initialLikeCount,
  onSuccess,
}: UseOptimisticLikeOptions): UseOptimisticLikeReturn {
  const [isLiked, setIsLiked] = useState<boolean>(initialIsLiked)
  const [likeCount, setLikeCount] = useState<number>(initialLikeCount)
  const [isPending, setIsPending] = useState<boolean>(false)

  // Store the "last committed" state for rollback
  const committedState = useRef<{ isLiked: boolean; likeCount: number }>({
    isLiked: initialIsLiked,
    likeCount: initialLikeCount,
  })

  // Prevent overlapping requests — if one is in-flight, buffer the next toggle
  const pendingToggleRef = useRef<boolean>(false)

  const toggleLike = useCallback(async (): Promise<void> => {
    // If an API call is already in-flight, buffer the intent and bail
    if (isPending) {
      pendingToggleRef.current = !pendingToggleRef.current
      return
    }

    // ── 1. Capture current state for rollback ──────────────────────────────
    const prevIsLiked = isLiked
    const prevLikeCount = likeCount

    // ── 2. Optimistic update ───────────────────────────────────────────────
    const nextIsLiked = !isLiked
    const nextLikeCount = nextIsLiked ? likeCount + 1 : Math.max(0, likeCount - 1)
    setIsLiked(nextIsLiked)
    setLikeCount(nextLikeCount)
    setIsPending(true)

    try {
      // ── 3. Fire API request ──────────────────────────────────────────────
      const response = await fetch(`/api/projects/like`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project_id: projectId })
      })

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(body.error ?? `Like request failed: ${response.status}`)
      }

      const data = (await response.json()) as LikeApiResponse

      // ── 4. Commit confirmed state from server ────────────────────────────
      setIsLiked(data.liked)
      setLikeCount(data.like_count ?? nextLikeCount)
      committedState.current = { isLiked: data.liked, likeCount: data.like_count ?? nextLikeCount }

      onSuccess?.(projectId, data.liked, data.like_count ?? nextLikeCount)
    } catch (err) {
      // ── 5. Revert to pre-optimistic state ────────────────────────────────
      setIsLiked(prevIsLiked)
      setLikeCount(prevLikeCount)

      const message = err instanceof Error ? err.message : 'Could not update like'
      toast.error('Action failed', {
        description: message,
        duration: 3000,
      })
    } finally {
      setIsPending(false)

      // ── 6. Drain the buffered toggle if user clicked again during in-flight
      if (pendingToggleRef.current) {
        pendingToggleRef.current = false
        // Use setTimeout to yield to the state batch before re-triggering
        setTimeout(() => {
          void toggleLike()
        }, 0)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, isLiked, likeCount, isPending, onSuccess])

  return {
    likeCount,
    isLiked,
    isPending,
    toggleLike: () => void toggleLike(),
  }
}

