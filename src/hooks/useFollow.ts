import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

// ────────────────────────────────────────────────────────────────────────────
// useFollow — manages follow/unfollow state for a target developer.
//
// Follow/unfollow mutations go through the secure server-side API route
//   POST   /api/users/[userId]/follow  (follow)
//   DELETE /api/users/[userId]/follow  (unfollow)
//
// The API route uses Clerk auth + Supabase admin client to bypass RLS,
// eliminating the "new row violates row level security" 42501 error that
// occurs when the browser anon client lacks a Supabase JWT.
//
// Read queries (follower count + follow status) are still done via the
// browser client with `select` — they hit the permissive SELECT policy and
// are safe to run without a Supabase JWT.
// ────────────────────────────────────────────────────────────────────────────

export function useFollow(targetUserId: string, currentUserId?: string) {
  const [isFollowing, setIsFollowing] = useState(false)
  const [followerCount, setFollowerCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isActionLoading, setIsActionLoading] = useState(false)

  // Browser client is only used for reads + realtime — no RLS-gated writes
  const supabase = createClient()

  useEffect(() => {
    if (!targetUserId) return

    const fetchFollowData = async () => {
      try {
        // Fetch follower count from users table
        const { data: rawUserData, error: userError } = await supabase
          .from('users')
          .select('follower_count' as any)
          .eq('clerk_id', targetUserId)
          .single()

        if (userError) throw userError
        if (rawUserData) {
          const userData = rawUserData as any
          setFollowerCount(userData.follower_count || 0)
        }

        // Fetch follow status if logged in (SELECT policy is open — no JWT needed)
        if (currentUserId) {
          const { data: followData, error: followError } = await supabase
            .from('user_follows' as any)
            .select('id')
            .eq('follower_id', currentUserId)
            .eq('following_id', targetUserId)
            .maybeSingle()

          if (followError && followError.code !== 'PGRST116') throw followError
          setIsFollowing(!!followData)
        }
      } catch (err) {
        console.error('Error fetching follow data:', err)
      } finally {
        setIsLoading(false)
      }
    }

    fetchFollowData()

    // Realtime subscription for live follower count changes
    const channel = supabase
      .channel(`user-follows-${targetUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'users',
          filter: `clerk_id=eq.${targetUserId}`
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
      supabase.removeChannel(channel)
    }
  }, [targetUserId, currentUserId]) // eslint-disable-line react-hooks/exhaustive-deps

  // ──────────────────────────────────────────────────────────────────────────
  // toggleFollow — calls the secure server API, NOT Supabase directly.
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
