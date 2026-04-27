import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

// ────────────────────────────────────────────────────────────────────────────
// useFollow — manages follow/unfollow state for a target developer.
//
// Parameters:
//   targetUserId  — the target user's Supabase UUID (profile.id)
//   currentUserId — the visitor's Supabase UUID (me.id from the page)
//
// How it works:
//   1. On mount, resolve both UUIDs → clerk_ids (needed because user_follows
//      stores clerk_ids, not UUIDs).
//   2. Check follow status using the resolved clerk_ids.
//   3. Subscribe to realtime follower_count updates on the users table.
//   4. Mutations (follow/unfollow) go to the secure server API route which
//      uses the Supabase admin client — no RLS issues ever.
// ────────────────────────────────────────────────────────────────────────────

export function useFollow(targetUserId: string, currentUserId?: string) {
  const [isFollowing, setIsFollowing] = useState(false)
  const [followerCount, setFollowerCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isActionLoading, setIsActionLoading] = useState(false)

  // Resolved clerk_ids (needed for user_follows queries)
  const targetClerkIdRef = useRef<string | null>(null)
  const currentClerkIdRef = useRef<string | null>(null)

  const supabase = createClient()

  useEffect(() => {
    if (!targetUserId) return

    let isMounted = true

    const init = async () => {
      try {
        // Step 1: resolve target UUID → clerk_id + follower_count in one query
        const { data: targetUser, error: targetError } = await supabase
          .from('users')
          .select('clerk_id, follower_count' as any)
          .eq('id', targetUserId)
          .single()

        if (targetError || !targetUser) {
          console.error('[useFollow] target user not found:', targetError)
          return
        }
        const tu = targetUser as any
        if (!isMounted) return

        targetClerkIdRef.current = tu.clerk_id
        setFollowerCount(tu.follower_count || 0)

        // Step 2: resolve current visitor UUID → clerk_id (if logged in)
        if (currentUserId) {
          const { data: meUser } = await supabase
            .from('users')
            .select('clerk_id' as any)
            .eq('id', currentUserId)
            .single()

          if (meUser && isMounted) {
            const mu = meUser as any
            currentClerkIdRef.current = mu.clerk_id

            // Step 3: check follow status using clerk_ids
            if (mu.clerk_id && tu.clerk_id) {
              const { data: followData } = await supabase
                .from('user_follows' as any)
                .select('id')
                .eq('follower_id', mu.clerk_id)
                .eq('following_id', tu.clerk_id)
                .maybeSingle()

              if (isMounted) setIsFollowing(!!followData)
            }
          }
        }
      } catch (err) {
        console.error('[useFollow] init error:', err)
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    init()

    // Realtime subscription — listen for follower_count changes on the target user
    const channel = supabase
      .channel(`user-follows-${targetUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'users',
          filter: `id=eq.${targetUserId}`,
        },
        (payload) => {
          const newPayload = payload.new as any
          if (newPayload && typeof newPayload.follower_count === 'number') {
            setFollowerCount(newPayload.follower_count)
          }
        }
      )
      .subscribe()

    return () => {
      isMounted = false
      supabase.removeChannel(channel)
    }
  }, [targetUserId, currentUserId]) // eslint-disable-line react-hooks/exhaustive-deps

  // ──────────────────────────────────────────────────────────────────────────
  // toggleFollow — calls the secure server API route.
  // The API route accepts the target's Supabase UUID and internally resolves
  // it to the clerk_id for the follow record — no RLS issues.
  // ──────────────────────────────────────────────────────────────────────────
  const toggleFollow = async () => {
    if (!currentUserId) {
      toast.info('Please sign in to follow developers')
      return
    }

    if (currentUserId === targetUserId) {
      toast.error('You cannot follow yourself')
      return
    }

    setIsActionLoading(true)

    // Optimistic UI update
    const previousState = isFollowing
    const previousCount = followerCount

    setIsFollowing(!previousState)
    setFollowerCount(prev => prev + (previousState ? -1 : 1))

    try {
      // targetUserId is the Supabase UUID — the API route handles the clerk_id resolution
      const method = previousState ? 'DELETE' : 'POST'
      const res = await fetch(`/api/users/${targetUserId}/follow`, {
        method,
        headers: { 'Content-Type': 'application/json' },
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body?.error || `Request failed with status ${res.status}`)
      }

      toast.success(previousState ? 'Unfollowed successfully' : 'Now following!')
    } catch (err: any) {
      // Revert optimistic update on failure
      setIsFollowing(previousState)
      setFollowerCount(previousCount)
      console.error('[useFollow] toggleFollow error:', err)
      toast.error(err.message || 'Failed to update follow status')
    } finally {
      setIsActionLoading(false)
    }
  }

  return {
    isFollowing,
    followerCount,
    isLoading,
    isActionLoading,
    toggleFollow,
  }
}
