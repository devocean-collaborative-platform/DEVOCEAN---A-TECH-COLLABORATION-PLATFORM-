'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import { toast } from 'sonner'
import { useUser } from '@clerk/nextjs'

interface UseOptimisticOpinionLikeOptions {
  opinionId: string
  initialIsLiked: boolean
  initialLikeCount: number
}

interface UseOptimisticOpinionLikeReturn {
  likeCount: number
  isLiked: boolean
  isPending: boolean
  toggleLike: () => void
}

export function useOptimisticOpinionLike({
  opinionId,
  initialIsLiked,
  initialLikeCount,
}: UseOptimisticOpinionLikeOptions): UseOptimisticOpinionLikeReturn {
  const { isSignedIn } = useUser()
  const [isLiked, setIsLiked] = useState<boolean>(initialIsLiked)
  const [likeCount, setLikeCount] = useState<number>(initialLikeCount)
  const [isPending, setIsPending] = useState<boolean>(false)
  const hasModifiedLocally = useRef(false)

  // Sync state with props for realtime updates
  useEffect(() => {
    if (!isPending) {
      if (!hasModifiedLocally.current) {
        setIsLiked(initialIsLiked)
      }
      // Always sync like count as it may contain realtime updates from others
      // but if we recently modified it, our local count might be more accurate temporarily.
      // We'll trust the prop if it's different.
      setLikeCount(initialLikeCount)
    }
  }, [initialIsLiked, initialLikeCount, isPending])

  const toggleLike = useCallback(async (): Promise<void> => {
    if (!isSignedIn) {
      toast.error('You must be signed in to like an opinion.')
      return
    }
    if (isPending) return

    const prevIsLiked = isLiked
    const prevLikeCount = likeCount

    const nextIsLiked = !isLiked
    const nextLikeCount = nextIsLiked ? likeCount + 1 : Math.max(0, likeCount - 1)
    
    setIsLiked(nextIsLiked)
    setLikeCount(nextLikeCount)
    setIsPending(true)

    try {
      const response = await fetch(`/api/opinions/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opinion_id: opinionId })
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => null)
        if (response.status === 403 && errData?.error === 'GO TO PROFILE AND FILL INFO FIRST') {
           throw new Error(errData.error)
        }
        throw new Error(`Like request failed: ${response.status}`)
      }

      const data = await response.json()
      hasModifiedLocally.current = true
      setIsLiked(data.liked)
      if (typeof data.like_count === 'number') {
        setLikeCount(data.like_count)
      }

    } catch (err: any) {
      setIsLiked(prevIsLiked)
      setLikeCount(prevLikeCount)
      if (err.message === 'GO TO PROFILE AND FILL INFO FIRST') {
        toast.error('Please go to your profile and set up your role first!')
      } else {
        toast.error('Could not update like', {
          duration: 3000,
        })
      }
    } finally {
      setIsPending(false)
    }
  }, [opinionId, isLiked, likeCount, isPending, isSignedIn])

  return { likeCount, isLiked, isPending, toggleLike }
}

