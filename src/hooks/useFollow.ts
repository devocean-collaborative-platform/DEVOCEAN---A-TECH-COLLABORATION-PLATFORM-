import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js'
import { toast } from 'sonner'
import { useAuth } from '@clerk/nextjs'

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

export function useFollow(targetUserId: string, currentUserId?: string, initialCount: number = 0) {
  const [isFollowing, setIsFollowing] = useState(false)
  const [followerCount, setFollowerCount] = useState(initialCount)
  const [isLoading, setIsLoading] = useState(true)
  const [isActionLoading, setIsActionLoading] = useState(false)

  // Resolved clerk_ids (needed for user_follows queries)
  const targetClerkIdRef = useRef<string | null>(null)
  const currentClerkIdRef = useRef<string | null>(null)

  const { getToken } = useAuth()
  const channelRef = useRef<any>(null)

  useEffect(() => {
    if (!targetUserId) return

    let isMounted = true
    let channel: any = null
    let localSupabase: any = null

    const init = async () => {
      try {
        const token = await getToken({ template: 'supabase' })
        const supabase = token 
          ? createSupabaseJsClient(
              process.env.NEXT_PUBLIC_SUPABASE_URL!,
              process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
              { global: { headers: { Authorization: `Bearer ${token}` } } }
            )
          : createClient()

        // Step 1: resolve target info (follower_count & clerk_id)
        // We try both UUID and clerk_id resolution.
        const { data: targetUser, error: targetError } = await (supabase as any)
          .from('users')
          .select('id, clerk_id, follower_count')
          .or(`id.eq.${targetUserId},clerk_id.eq.${targetUserId}`)
          .maybeSingle()

        if (targetUser) {
          targetClerkIdRef.current = targetUser.clerk_id
          setFollowerCount(targetUser.follower_count || 0)
        } else {
          console.warn('[useFollow] Could not resolve target user via client-side Supabase. This is expected if RLS is strict.', targetError)
        }
        
        if (!isMounted) return

        // Step 2: check follow status via API (MUCH more reliable as it uses adminClient)
        try {
          const res = await fetch(`/api/users/${targetUserId}/follow`, { 
            cache: 'no-store',
            headers: { 'Pragma': 'no-cache' }
          })
          if (res.ok) {
            const data = await res.json()
            if (isMounted) {
              console.log(`[useFollow] Status check for ${targetUserId}: ${data.isFollowing ? 'FOLLOWING' : 'NOT FOLLOWING'}`)
              setIsFollowing(!!data.isFollowing)
            }
          } else {
            console.warn('[useFollow] API status check failed with status:', res.status)
          }
        } catch (err) {
          console.error('[useFollow] follow check error:', err)
        }
      } catch (err) {
        console.error('[useFollow] init error:', err)
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    const setupRealtime = async () => {
      const token = await getToken({ template: 'supabase' })
      if (!token) {
        console.warn('[useFollow] No Supabase token available for realtime')
        return
      }

      // Create an authenticated client for Realtime
      const { createClient: createSupabaseClient } = await import('@supabase/supabase-js')
      localSupabase = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          global: { headers: { Authorization: `Bearer ${token}` } }
        }
      )

      channel = localSupabase
        .channel(`user-follows-${targetUserId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'users',
            filter: `id=eq.${targetUserId}`,
          },
          (payload: any) => {
            const newPayload = payload.new
            if (newPayload && typeof newPayload.follower_count === 'number') {
              console.log(`[useFollow] 📈 Real-time count update for ${targetUserId}: ${newPayload.follower_count}`)
              setFollowerCount(newPayload.follower_count)
            }
          }
        )
        .subscribe()
      
      channelRef.current = channel
    }

    init()
    setupRealtime()

    return () => {
      isMounted = false
      if (channel) {
        channel.unsubscribe()
      }
    }
  }, [targetUserId, currentUserId, getToken])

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
