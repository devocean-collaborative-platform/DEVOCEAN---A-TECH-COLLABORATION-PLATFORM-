"use client"

import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js'
import { useAuth } from '@clerk/nextjs'
import { Skeleton } from '@/components/ui/Skeleton'
import Image from 'next/image'
import Link from 'next/link'
import { UserMinus } from 'lucide-react'
import { toast } from 'sonner'

// ─────────────────────────────────────────────────────────────────────────────
// SettingsFollowing
//
// Props:
//   clerkId    — the current user's Clerk ID (matches user_follows.follower_id)
//   supabaseId — the current user's Supabase UUID (for realtime filter)
//
// Bugs fixed:
//   1. Was passing profile.id (UUID) as userId, but user_follows.follower_id
//      stores clerk_id → query always returned empty. Now uses clerkId.
//   2. Profile image/name linked to /profile/${clerk_id} — wrong! The profile
//      page queries users.id (UUID). Now fetches id + clerk_id and links with UUID.
//   3. handleUnfollow was passing clerk_id to the API DELETE route which expects
//      Supabase UUID in the URL. Fixed to pass user.id (UUID).
//   4. Direct Supabase delete for unfollow was blocked by RLS. Now uses API route.
//   5. Added Realtime subscription so list updates live.
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  clerkId: string      // Current user's Clerk ID
  supabaseId: string   // Current user's Supabase UUID (for realtime)
}

interface FollowedUser {
  id: string           // Supabase UUID — used for profile link + API calls
  clerk_id: string     // Clerk ID — used as the key
  user_role: string | null
  full_name: string | null
  avatar_url: string | null
  primary_profession: string | null
  tagline: string | null
  client_profiles?: { position_in_company: string | null }[]
}

export default function SettingsFollowing({ clerkId, supabaseId }: Props) {
  const [following, setFollowing] = useState<FollowedUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [unfollowingIds, setUnfollowingIds] = useState<Set<string>>(new Set())
  const { getToken } = useAuth()
  const supabase = useMemo(() => createClient(), [])

  const fetchFollowing = useCallback(async () => {
    try {
      const token = await getToken({ template: 'supabase' })
      const supabaseAuth = token 
        ? createSupabaseJsClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            { global: { headers: { Authorization: `Bearer ${token}` } } }
          )
        : supabase;

      // Step 1: Get all ids this user is following
      const { data: followRows, error: followError } = await (supabaseAuth as any)
        .from('user_follows')
        .select('following_id')
        .or(`follower_id.eq.${clerkId},follower_id.eq.${supabaseId}`)

      if (followError) {
        console.error('[SettingsFollowing] follow query error:', followError)
        throw followError
      }

      if (!followRows || (followRows as any[]).length === 0) {
        console.log('[SettingsFollowing] No following records found for:', { clerkId, supabaseId })
        setFollowing([])
        setIsLoading(false)
        return
      }

      const followingIds = (followRows as any[]).map((r) => r.following_id)
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const uuids = followingIds.filter(id => uuidRegex.test(id));
      const clerkIds = followingIds.filter(id => !uuidRegex.test(id));

      const orConditions: string[] = [];
      if (clerkIds.length > 0) {
        orConditions.push(`clerk_id.in.(${clerkIds.map(id => `"${id}"`).join(',')})`);
      }
      if (uuids.length > 0) {
        orConditions.push(`id.in.(${uuids.map(id => `"${id}"`).join(',')})`);
      }

      if (orConditions.length === 0) {
        setFollowing([]);
        setIsLoading(false);
        return;
      }

      const { data: users, error: usersError } = await (supabaseAuth as any)
        .from('users')
        .select('id, clerk_id, user_role, full_name, avatar_url, primary_profession, tagline, client_profiles(position_in_company)')
        .or(orConditions.join(','));

      if (usersError) {
        console.error('[SettingsFollowing] users fetch error:', usersError)
        // Fallback to separate queries if the OR query is too complex
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const uuids = followingIds.filter(id => uuidRegex.test(id));
        const clerkIds = followingIds.filter(id => !uuidRegex.test(id));

        let allUsers: FollowedUser[] = [];
        if (clerkIds.length > 0) {
          const { data: cUsers } = await (supabaseAuth as any).from('users').select('id, clerk_id, user_role, full_name, avatar_url, primary_profession, tagline, client_profiles(position_in_company)').in('clerk_id', clerkIds)
          if (cUsers) allUsers = [...allUsers, ...(cUsers as any)]
        }
        if (uuids.length > 0) {
          const { data: uUsers } = await (supabaseAuth as any).from('users').select('id, clerk_id, user_role, full_name, avatar_url, primary_profession, tagline, client_profiles(position_in_company)').in('id', uuids)
          if (uUsers) {
            const existingIds = new Set(allUsers.map(u => u.id))
            allUsers = [...allUsers, ...(uUsers as any[]).filter(u => !existingIds.has(u.id))]
          }
        }
        setFollowing(allUsers)
      } else {
        setFollowing(users || [])
      }
    } catch (err) {
      console.error('[SettingsFollowing] unexpected fetch error:', err)
    } finally {
      setIsLoading(false)
    }
  }, [clerkId, supabaseId, getToken, supabase])

  // Initial fetch
  useEffect(() => {
    fetchFollowing()
  }, [fetchFollowing])

  // Realtime: refresh when user_follows changes for this user
  useEffect(() => {
    let channel: any = null;

    const setupRealtime = async () => {
      const token = await getToken({ template: 'supabase' })
      const supabaseAuth = token 
        ? createSupabaseJsClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            { global: { headers: { Authorization: `Bearer ${token}` } } }
          )
        : supabase;

      channel = supabaseAuth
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
            fetchFollowing()
          }
        )
        .subscribe()
    }

    setupRealtime()

    return () => {
      if (channel) supabase.removeChannel(channel)
    }
  }, [clerkId, supabase, fetchFollowing, getToken])

  const handleUnfollow = async (targetUser: FollowedUser) => {
    // The API DELETE route expects the target's Supabase UUID in [userId]
    setUnfollowingIds((prev) => new Set(prev).add(targetUser.id))
    try {
      const res = await fetch(`/api/users/${targetUser.id}/follow`, {
        method: 'DELETE',
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.error || 'Failed to unfollow')
      }

      // Optimistically remove from list by clerk_id (the unique key)
      setFollowing((prev) => prev.filter((u) => u.clerk_id !== targetUser.clerk_id))
      toast.success(`Unfollowed ${targetUser.full_name || 'user'}`)
    } catch (err: any) {
      console.error('[SettingsFollowing] unfollow error:', err)
      toast.error(err.message || 'Failed to unfollow')
    } finally {
      setUnfollowingIds((prev) => {
        const next = new Set(prev)
        next.delete(targetUser.id)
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
              const isUnfollowing = unfollowingIds.has(user.id)
              // Profile route expects Supabase UUID: /profile/[uuid]
              const profileHref = `/profile/${user.id}`

              return (
                <div
                  key={user.clerk_id}
                  className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/[0.04] transition-colors"
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    {/* Profile image — clicking redirects to profile */}
                    <Link href={profileHref} className="shrink-0">
                      <Image
                        src={
                          user.avatar_url ||
                          `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.clerk_id}`
                        }
                        alt={user.full_name || 'User'}
                        width={48}
                        height={48}
                        className="rounded-full bg-[#1b1b20] hover:ring-2 hover:ring-[var(--brand-aqua)] transition-all cursor-pointer"
                      />
                    </Link>

                    {/* Name + profession — also links to profile */}
                    <Link href={profileHref} className="min-w-0 hover:opacity-80 transition-opacity">
                      <h3 className="font-bold text-white text-sm truncate">
                        {user.full_name || 'Unknown User'}
                      </h3>
                      <p className="text-xs text-white/40 mt-0.5 line-clamp-1">
                        {user.user_role === 'client' ? (user.client_profiles?.[0]?.position_in_company || user.tagline || 'Client') : (user.tagline || user.primary_profession || 'Developer')}
                      </p>
                    </Link>
                  </div>

                  <button
                    onClick={() => handleUnfollow(user)}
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
