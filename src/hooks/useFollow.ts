import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

export function useFollow(targetUserId: string, currentUserId?: string) {
  const [isFollowing, setIsFollowing] = useState(false)
  const [followerCount, setFollowerCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isActionLoading, setIsActionLoading] = useState(false)
  const supabase = createClient()

  useEffect(() => {
    if (!targetUserId) return

    const fetchFollowData = async () => {
      try {
        // Fetch follower count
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

        // Fetch follow status if logged in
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

    // Realtime subscription for follower count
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
  }, [targetUserId, currentUserId, supabase])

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
      if (previousState) {
        // Unfollow
        const { error } = await supabase
          .from('user_follows' as any)
          .delete()
          .eq('follower_id', currentUserId)
          .eq('following_id', targetUserId)

        if (error) throw error
        toast.success('Unfollowed successfully')
      } else {
        // Follow
        const { error } = await supabase
          .from('user_follows' as any)
          .insert({
            follower_id: currentUserId,
            following_id: targetUserId
          })

        if (error) throw error
        toast.success('Following successfully')
      }
    } catch (err: any) {
      // Revert optimistic update
      setIsFollowing(previousState)
      setFollowerCount(previousCount)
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
    toggleFollow
  }
}
