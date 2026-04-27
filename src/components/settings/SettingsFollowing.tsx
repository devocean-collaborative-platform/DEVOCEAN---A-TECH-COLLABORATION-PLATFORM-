"use client"

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Skeleton } from '@/components/ui/Skeleton'
import Image from 'next/image'
import Link from 'next/link'
import { UserMinus } from 'lucide-react'
import { toast } from 'sonner'

// ─────────────────────────────────────────────────────────────────────────────
// SettingsFollowing
//
// Props:
//   clerkId   — the current user's Clerk ID (matches user_follows.follower_id)
//   supabaseId — the current user's Supabase UUID  (used for realtime filter)
//
// Bugs fixed:
//   - Was passing profile.id (UUID) as userId but user_follows.follower_id
//     stores clerk_id → query always returned empty.
//   - Unfollow was calling Supabase directly (blocked by RLS). Now uses the
//     API route which runs under the service role.
//   - Added Supabase Realtime subscription so the list updates live when the
//     user follows/unfollows from another tab or device.
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  clerkId: string      // Current user's Clerk ID
  supabaseId: string   // Current user's Supabase UUID (for realtime)
}

interface FollowedUser {
  clerk_id: string
  full_name: string | null
  avatar_url: string | null
  primary_profession: string | null
  tagline: string | null
}

export default function SettingsFollowing({ clerkId, supabaseId }: Props) {
  const [following, setFollowing] = useState<FollowedUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [unfollowingIds, setUnfollowingIds] = useState<Set<string>>(new Set())
  const supabase = createClient()

  const fetchFollowing = useCallback(async () => {
    try {
      // Step 1: Get all clerk_ids this user follows
      const { data: followRows, error: followError } = await supabase
        .from('user_follows' as any)
        .select('following_id')
        .eq('follower_id', clerkId)   // ← clerk_id matches user_follows.follower_id

      if (followError) throw followError
      if (!followRows || followRows.length === 0) {
        setFollowing([])
        return
      }

      const followingClerkIds = (followRows as any[]).map((r) => r.following_id)

      // Step 2: Fetch user details for those clerk_ids
      const { data: users, error: usersError } = await supabase
        .from('users')
        .select('clerk_id, full_name, avatar_url, primary_profession, tagline')
        .in('clerk_id', followingClerkIds)

      if (usersError) throw usersError
      setFollowing((users as FollowedUser[]) || [])
    } catch (err) {
      console.error('[SettingsFollowing] fetch error:', err)
    } finally {
      setIsLoading(false)
    }
  }, [clerkId, supabase])

  // Initial fetch
  useEffect(() => {
    fetchFollowing()
  }, [fetchFollowing])

  // Realtime: refresh when user_follows changes for this user
  useEffect(() => {
    const channel = supabase
      .channel(`settings-following-${clerkId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_follows',
          filter: `follower_id=eq.${clerkId}`,
        },
        () => {
          // Re-fetch on any change (INSERT = new follow, DELETE = unfollow)
          fetchFollowing()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [clerkId, supabase, fetchFollowing])

  const handleUnfollow = async (targetSupabaseId: string) => {
    // targetSupabaseId is the Supabase UUID of the user to unfollow
    // The API route accepts Supabase UUID in [userId] and resolves to clerk_id internally
    setUnfollowingIds((prev) => new Set(prev).add(targetSupabaseId))
    try {
      const res = await fetch(`/api/users/${targetSupabaseId}/follow`, {
        method: 'DELETE',
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || 'Failed to unfollow')
      }

      // Optimistically remove from list
      setFollowing((prev) => prev.filter((u) => u.clerk_id !== targetSupabaseId))
      toast.success('Unfollowed successfully')
    } catch (err: any) {
      console.error('[SettingsFollowing] unfollow error:', err)
      toast.error(err.message || 'Failed to unfollow')
    } finally {
      setUnfollowingIds((prev) => {
        const next = new Set(prev)
        next.delete(targetSupabaseId)
        return next
      })
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold font-lexend text-white flex items-center gap-2">
          Following
          {!isLoading && (
            <span className="text-sm font-normal text-muted-foreground">
              ({following.length})
            </span>
          )}
        </h2>
      </div>

      <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-6">
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="w-12 h-12 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : following.length === 0 ? (
          <div className="text-center py-10">
            <p className="text-muted-foreground text-sm">You are not following anyone yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {following.map((user) => {
              const isUnfollowing = unfollowingIds.has(user.clerk_id)
              return (
                <div
                  key={user.clerk_id}
                  className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/[0.04] transition-colors"
                >
                  <Link
                    href={`/profile/${user.clerk_id}`}
                    className="flex items-center gap-4 flex-1 min-w-0"
                  >
                    <Image
                      src={
                        user.avatar_url ||
                        `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.clerk_id}`
                      }
                      alt={user.full_name || 'User'}
                      width={48}
                      height={48}
                      className="rounded-full bg-[#1b1b20] shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="font-bold text-white text-sm truncate">
                        {user.full_name || 'Unknown User'}
                      </h3>
                      <p className="text-xs text-muted-foreground truncate">
                        {user.primary_profession || user.tagline || 'Developer'}
                      </p>
                    </div>
                  </Link>

                  <button
                    onClick={() => handleUnfollow(user.clerk_id)}
                    disabled={isUnfollowing}
                    className="ml-4 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest text-red-400 bg-red-400/10 hover:bg-red-400/20 transition-colors flex items-center gap-1.5 shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                    {isUnfollowing ? 'Removing…' : 'Unfollow'}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
