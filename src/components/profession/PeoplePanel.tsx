'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { getDomainBySlug } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import { useSearch } from '@/hooks/useSearch'
import { Loader2, Search, X } from 'lucide-react'

export interface UserSnippet {
  id: string
  full_name: string
  avatar_url: string | null
  tagline: string | null
  primary_domain: string | null
  is_active: boolean | null
  is_admin?: boolean | null
  subscription_tier?: string | null
  is_verified?: boolean | null
  overall_rating?: number | null
}

export interface PeoplePanelProps {
  users: UserSnippet[]
  domainSlug: string
  className?: string
}

export default function PeoplePanel({ users, domainSlug, className }: PeoplePanelProps) {
  const [searchQuery, setSearchQuery] = React.useState('')
  const [isSearchOpen, setIsSearchOpen] = React.useState(false)
  const domain = getDomainBySlug(domainSlug)
  const accentColor = domain?.accentColor || '#3B82F6'

  const { 
    setQuery, 
    users: searchResults, 
    isLoading, 
    isEmpty 
  } = useSearch({ type: 'users', limit: 15 })

  React.useEffect(() => {
    setQuery(searchQuery)
  }, [searchQuery, setQuery])

  const displayUsers = isEmpty ? users : searchResults as any[]

  return (
    <div className={cn("w-full h-full lg:w-80 shrink-0", className)}>
      <div className="lg:sticky lg:top-40 w-full bg-transparent lg:bg-[#1b1b20]/50 backdrop-blur-md rounded-2xl border-none lg:border lg:border-white/5 lg:p-5 p-0 transition-all duration-300">
        <div className="flex items-center justify-between mb-6 group/title">
          {!isSearchOpen ? (
            <>
              <h3 className="text-[12px] font-black text-white/40 uppercase tracking-[0.2em]">
                Top Minds
              </h3>
              <button 
                onClick={() => setIsSearchOpen(true)}
                className="p-1.5 rounded-lg bg-white/5 border border-white/5 text-white/40 hover:text-white hover:border-white/10 transition-all"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 w-full bg-[#0a0a0c] border border-white/10 rounded-xl px-3 py-1.5 animate-in fade-in slide-in-from-right-2 duration-300">
              <Search className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <input 
                autoFocus
                type="text"
                placeholder="Search name or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent border-none text-[12px] text-white focus:outline-none placeholder:text-gray-600 outline-none ring-0 w-full font-medium"
              />
              <button onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}>
                <X className="w-3.5 h-3.5 text-gray-500 hover:text-white transition-colors" />
              </button>
            </div>
          )}
        </div>

        {isLoading && (
          <div className="flex justify-center py-4">
            <Loader2 className="w-5 h-5 text-[#00E5FF] animate-spin" />
          </div>
        )}

        <div className="flex flex-col gap-3">
          {displayUsers.slice(0, 15).map((user) => {
            const userDomain = getDomainBySlug(user.primary_domain || '')
            const userAccent = userDomain?.accentColor || accentColor
            const isPro = user.subscription_tier === 'pro' || user.is_verified

            return (
              <div 
                key={user.id} 
                className="group flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 hover:bg-white/[0.07] transition-all"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="relative w-10 h-10 rounded-full shrink-0">
                    <div 
                      className="w-full h-full rounded-full p-[2px] shadow-[inset_0_0_10px_rgba(0,0,0,0.8)]"
                      style={{ background: `linear-gradient(135deg, ${userAccent}, transparent)` }}
                    >
                      <div className="w-full h-full rounded-full bg-[#1b1b20] overflow-hidden relative border border-white/5">
                          {user.avatar_url ? (
                          <Image src={user.avatar_url} alt={user.full_name || 'User'} fill className="object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-white/5 text-xs text-white/70 font-bold">
                            {(user.full_name || 'U').charAt(0)}
                          </div>
                        )}
                      </div>
                    </div>
                    {/* Availability Dot */}
                    <div 
                      className={cn(
                        "absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#111] z-10",
                        user.is_active ? "bg-green-500" : "bg-gray-500"
                      )}
                    />
                  </div>

                  <div className="flex flex-col overflow-hidden w-full">
                    <span className="flex items-center flex-wrap gap-1.5 text-sm font-medium text-white group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-white/70 transition-colors">
                      <span className="truncate max-w-[120px]">{user.full_name || 'Developer'}</span>
                      <VerifiedBadge 
                        tier={user.subscription_tier} 
                        isAdmin={user.is_admin} 
                        isVerified={user.is_verified}
                        size="sm" 
                      />
                      {userDomain?.name && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-white/[0.05] text-[#00E5FF] border border-[#00E5FF]/20 font-bold uppercase tracking-wider">
                          {userDomain.name}
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-gray-400 truncate w-full mt-0.5 opacity-60">
                      {user.tagline || 'Developer'}
                    </span>
                  </div>
                </div>

                <Link href={`/profile/${user.id}`} className="shrink-0 ml-2">
                  <button 
                    className="h-8 px-3 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-[11px] font-bold text-white/70 hover:text-white transition-colors"
                  >
                    Profile
                  </button>
                </Link>
              </div>
            )
          })}
        </div>

        {users.length > 10 && (
          <button className="w-full mt-4 py-2 text-sm font-medium text-gray-400 hover:text-white transition-colors text-center">
            View All
          </button>
        )}
      </div>
    </div>
  )
}

