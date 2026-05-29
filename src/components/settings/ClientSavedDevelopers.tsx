"use client"

import { useState, useEffect, useCallback } from 'react'
import { BookmarkMinus, ExternalLink, Loader2, User as UserIcon } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import Image from 'next/image'
import { getClientSavedDevelopers, clientUnsaveDeveloper } from '@/app/actions/client-saved-developers'

interface SavedDeveloper {
  id: string
  reason: string | null
  created_at: string
  saved_user: {
    id: string
    full_name: string
    username: string | null
    primary_profession: string | null
    avatar_url: string | null
  }
}

export default function ClientSavedDevelopers({ clientId }: { clientId: string }) {
  const [developers, setDevelopers] = useState<SavedDeveloper[]>([])
  const [loading, setLoading] = useState(true)
  const [removingId, setRemovingId] = useState<string | null>(null)

  const fetchDevelopers = useCallback(async () => {
    try {
      const { data, error } = await getClientSavedDevelopers()
      if (error) throw new Error(error)
      setDevelopers((data as unknown as SavedDeveloper[]) || [])
    } catch (err) {
      console.error('Error fetching saved developers:', err)
      toast.error('Failed to load saved developers')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDevelopers()
    const onFocus = () => fetchDevelopers()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [fetchDevelopers])

  const handleUnsave = async (devId: string) => {
    try {
      setRemovingId(devId)
      setDevelopers(prev => prev.filter(d => d.saved_user?.id !== devId))
      const result = await clientUnsaveDeveloper(devId)
      if (result.error) throw new Error(result.error)
      toast.success('Developer removed from saved list')
    } catch (err) {
      console.error(err)
      toast.error('Failed to remove developer')
      fetchDevelopers()
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div>
        <h2 className="text-xl font-bold text-white">Saved Developers</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Developers you've bookmarked for future collaboration or hiring.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-brand-purple" />
        </div>
      ) : developers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center border border-white/5 rounded-2xl bg-white/[0.02]">
          <div className="w-16 h-16 mb-4 rounded-full bg-white/5 flex items-center justify-center">
            <UserIcon className="w-8 h-8 text-white/20" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">No developers saved yet</h3>
          <p className="text-sm text-white/50 max-w-[300px]">
            Browse developer profiles and click Save to keep them here for easy access.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 w-full">
          {developers.map((item) => {
            const dev = item.saved_user
            if (!dev) return null
            return (
              <div
                key={item.id}
                className="group relative flex items-center gap-4 p-4 rounded-2xl bg-white/[0.03] border border-white/10 hover:border-brand-purple/30 transition-all hover:-translate-y-0.5 shadow-sm"
              >
                {/* Avatar */}
                <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-white/10 group-hover:border-brand-purple/40 transition-colors">
                  {dev.avatar_url ? (
                    <Image src={dev.avatar_url} alt={dev.full_name} fill className="object-cover" />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-brand-purple/20 to-brand-cyan/20 flex items-center justify-center">
                      <UserIcon className="w-6 h-6 text-white/50" />
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">{dev.full_name}</h3>
                  {dev.primary_profession && (
                    <p className="text-[11px] text-brand-purple/80 uppercase tracking-wider font-semibold truncate mt-0.5">
                      {dev.primary_profession}
                    </p>
                  )}
                  {dev.username && (
                    <p className="text-[10px] text-white/30 truncate mt-0.5">@{dev.username}</p>
                  )}
                  {item.reason && (
                    <p className="text-[11px] text-brand-amber/70 font-lexend mt-1.5 border-l-2 border-brand-amber/30 pl-2 whitespace-pre-wrap break-words line-clamp-2">
                      {item.reason}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 shrink-0">
                  <Link
                    href={`/profile/${dev.id}`}
                    className="w-8 h-8 flex justify-center items-center rounded-lg bg-brand-cyan/10 text-brand-cyan hover:bg-brand-cyan/20 transition-colors"
                    title="View Profile"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => handleUnsave(dev.id)}
                    disabled={removingId === dev.id}
                    className="w-8 h-8 flex justify-center items-center rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors disabled:opacity-50"
                    title="Remove from Saved"
                  >
                    {removingId === dev.id ? (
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
