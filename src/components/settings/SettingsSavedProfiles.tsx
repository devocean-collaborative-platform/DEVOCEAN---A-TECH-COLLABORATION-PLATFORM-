"use client"

import { useState, useEffect, useCallback } from 'react'
import { BookmarkMinus, ExternalLink, Loader2, User as UserIcon } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import Image from 'next/image'
import { getSavedProfiles } from '@/app/actions/saved-profiles'

interface SavedProfile {
  id: string
  reason: string | null
  saved_user: {
    id: string
    full_name: string
    username: string | null
    primary_profession: string | null
    avatar_url: string | null
  }
}

export default function SettingsSavedProfiles({ userId }: { userId: string }) {
  const [profiles, setProfiles] = useState<SavedProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [removingId, setRemovingId] = useState<string | null>(null)

  const fetchProfiles = useCallback(async () => {
    try {
      const { data, error } = await getSavedProfiles()
      if (error) throw new Error(error)
      
      setProfiles(data as unknown as SavedProfile[])
    } catch (err) {
      console.error('Error fetching saved profiles:', err)
      toast.error('Failed to load saved profiles')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchProfiles()

    // Since we removed WebSocket realtime due to Clerk configuration limits, 
    // we use a practical "focus" listener to refresh data when user switches tabs and comes back.
    const onFocus = () => fetchProfiles()
    window.addEventListener('focus', onFocus)
    
    return () => {
      window.removeEventListener('focus', onFocus)
    }
  }, [fetchProfiles])

  const handleUnsave = async (savedId: string) => {
    try {
      setRemovingId(savedId)
      // Optimistic update
      setProfiles(prev => prev.filter(p => p.saved_user.id !== savedId))

      const response = await fetch(`/api/users/${savedId}/save`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Failed to unsave')
      }
      
      toast.success('Profile removed from saved list')
    } catch (err) {
      console.error(err)
      toast.error('Failed to remove profile')
      // Revert optimistic update by refetching
      fetchProfiles()
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <div className="neumorphic-container p-6 md:p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-xl font-bold text-foreground">Saved Profiles</h2>
          <p className="text-muted-foreground text-sm mt-1">People you have bookmarked for future collaboration</p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-brand-purple" />
        </div>
      ) : profiles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center border border-white/5 rounded-2xl bg-white/[0.02]">
          <div className="w-16 h-16 mb-4 rounded-full bg-white/5 flex items-center justify-center">
            <UserIcon className="w-8 h-8 text-white/20" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">No profiles saved yet</h3>
          <p className="text-sm text-white/50 max-w-[280px]">
             When you find someone interesting, click the SAVE button on their profile to keep them here.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6 w-full">
          {profiles.map((profile) => {
            const user = profile.saved_user
            // Failsafe in case of broken relation
            if (!user) return null

            return (
              <div 
                key={profile.id}
                className="group relative flex items-center gap-4 p-4 rounded-2xl bg-[var(--card-bg)] border border-[var(--card-border)] shadow-[4px_4px_10px_rgba(0,0,0,0.1),-4px_-4px_10px_rgba(255,255,255,0.8)] dark:shadow-[4px_4px_10px_rgba(0,0,0,0.5),-4px_-4px_10px_rgba(255,255,255,0.02)] transition-all hover:-translate-y-1"
              >
                <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-white/10 dark:border-white/5 group-hover:border-brand-purple/50 transition-colors">
                  {user.avatar_url ? (
                    <Image
                      src={user.avatar_url}
                      alt={user.full_name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-brand-purple/20 to-brand-cyan/20 flex items-center justify-center">
                      <UserIcon className="w-6 h-6 text-white/50" />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-foreground truncate">
                    {user.full_name}
                  </h3>
                  {user.primary_profession && (
                    <p className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold truncate mt-0.5">
                      {user.primary_profession}
                    </p>
                  )}
                  {user.username && (
                    <p className="text-[10px] text-white/30 truncate mt-1">
                      @{user.username}
                    </p>
                  )}
                  {profile.reason && (
                    <p className="text-[11px] text-brand-amber/70 font-lexend mt-1.5 border-l-2 border-brand-amber/30 pl-2 whitespace-pre-wrap break-words">
                      {profile.reason}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Link 
                    href={`/profile/${user.id}`}
                    className="w-8 h-8 flex justify-center items-center rounded-lg bg-brand-cyan/10 text-brand-cyan hover:bg-brand-cyan/20 transition-colors"
                    title="View Profile"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                  <button 
                    onClick={() => handleUnsave(user.id)}
                    disabled={removingId === user.id}
                    className="w-8 h-8 flex justify-center items-center rounded-lg bg-brand-red/10 text-brand-red hover:bg-brand-red/20 transition-colors disabled:opacity-50"
                    title="Remove from Saved"
                  >
                    {removingId === user.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <BookmarkMinus className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

