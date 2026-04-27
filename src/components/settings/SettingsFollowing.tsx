"use client"

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Skeleton } from '@/components/ui/Skeleton'
import Image from 'next/image'
import Link from 'next/link'
import { UserMinus } from 'lucide-react'
import { toast } from 'sonner'

export default function SettingsFollowing({ userId }: { userId: string }) {
  const [following, setFollowing] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const fetchFollowing = async () => {
      try {
        const { data, error } = await supabase
          .from('user_follows' as any)
          .select(`
            following_id,
            users!user_follows_following_id_fkey(
              clerk_id,
              full_name,
              avatar_url,
              primary_profession,
              tagline
            )
          `)
          .eq('follower_id', userId)

        if (error) throw error
        if (data) {
          // Extract the users data
          setFollowing(data.map((item: any) => item.users).filter(Boolean))
        }
      } catch (err) {
        console.error('Error fetching following list:', err)
      } finally {
        setIsLoading(false)
      }
    }

    fetchFollowing()
  }, [userId, supabase])

  const handleUnfollow = async (targetId: string) => {
    try {
      const { error } = await supabase
        .from('user_follows' as any)
        .delete()
        .eq('follower_id', userId)
        .eq('following_id', targetId)

      if (error) throw error
      
      setFollowing(prev => prev.filter(user => user.clerk_id !== targetId))
      toast.success('Unfollowed successfully')
    } catch (err) {
      toast.error('Failed to unfollow')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold font-lexend text-white flex items-center gap-2">
          Following
        </h2>
      </div>
      
      <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-6">
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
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
            {following.map(user => (
              <div key={user.clerk_id} className="flex items-center justify-between p-4 bg-white/[0.02] border border-white/5 rounded-xl hover:bg-white/[0.04] transition-colors">
                <Link href={`/profile/${user.clerk_id}`} className="flex items-center gap-4 flex-1 min-w-0">
                  <Image 
                    src={user.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.clerk_id}`}
                    alt={user.full_name || 'User'}
                    width={48}
                    height={48}
                    className="rounded-full bg-[#1b1b20]"
                  />
                  <div className="min-w-0">
                    <h3 className="font-bold text-white text-sm truncate">{user.full_name}</h3>
                    <p className="text-xs text-muted-foreground truncate">{user.primary_profession || user.tagline}</p>
                  </div>
                </Link>
                
                <button
                  onClick={() => handleUnfollow(user.clerk_id)}
                  className="ml-4 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest text-red-400 bg-red-400/10 hover:bg-red-400/20 transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  Unfollow
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
