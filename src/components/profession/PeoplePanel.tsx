'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { getDomainBySlug } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import { useSearch } from '@/hooks/useSearch'
import { Loader2, Search, X, ArrowUpRight } from 'lucide-react'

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
  } = useSearch({ type: 'users', limit: 15, domain: domainSlug })

  React.useEffect(() => {
    setQuery(searchQuery)
  }, [searchQuery, setQuery])

  const displayUsers = isEmpty ? users : searchResults as any[]

  return (
    <div className={cn("w-full h-full lg:w-96 shrink-0", className)}>
      <div className="lg:sticky lg:top-40 w-full bg-transparent lg:bg-[#1b1b20]/40 backdrop-blur-md rounded-[24px] border-none lg:border lg:border-white/5 lg:p-6 p-0 transition-all duration-300">
        <div className="flex items-center justify-between mb-8 group/title px-2">
          {!isSearchOpen ? (
            <>
              <h3 className="text-[14px] font-black text-white/50 uppercase tracking-[0.25em]">
                Top Minds
              </h3>
              <button 
                onClick={() => setIsSearchOpen(true)}
                className="p-2 rounded-xl bg-white/5 border border-white/5 text-white/40 hover:text-white hover:border-white/10 transition-all shadow-lg"
              >
                <Search className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3 w-full bg-[#0a0a0c] border border-white/10 rounded-2xl px-4 py-2.5 animate-in fade-in slide-in-from-right-2 duration-300">
              <Search className="w-4 h-4 text-gray-500 shrink-0" />
              <input 
                autoFocus
                type="text"
                placeholder="Search name or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent border-none text-[14px] text-white focus:outline-none placeholder:text-gray-600 outline-none ring-0 w-full font-medium"
              />
              <button onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}>
                <X className="w-4 h-4 text-gray-500 hover:text-white transition-colors" />
              </button>
            </div>
          )}
        </div>

        {isLoading && (
          <div className="flex justify-center py-6">
            <Loader2 className="w-6 h-6 text-[#00E5FF] animate-spin" />
          </div>
        )}

        <div className="flex flex-col gap-4">
          {displayUsers.slice(0, 15).map((user) => {
            const userDomain = getDomainBySlug(user.primary_domain || '')
            const userAccent = userDomain?.accentColor || accentColor
            const rating = user.overall_rating || 0

            return (
              <div 
                key={user.id} 
                className="group flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:border-[#00E5FF]/20 hover:bg-white/[0.07] transition-all duration-300 hover:shadow-[0_8px_30px_rgb(0,0,0,0.4)]"
              >
                <div className="flex items-center gap-4 overflow-hidden">
                  <div className="relative w-12 h-12 rounded-full shrink-0">
                    <div 
                      className="w-full h-full rounded-full p-[2px] shadow-[inset_0_0_10px_rgba(0,0,0,0.8)]"
                      style={{ background: `linear-gradient(135deg, ${userAccent}, transparent)` }}
                    >
                      <div className="w-full h-full rounded-full bg-[#1b1b20] overflow-hidden relative border border-white/5">
                          {user.avatar_url ? (
                          <Image src={user.avatar_url} alt={user.full_name || 'User'} fill className="object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-white/5 text-sm text-white/70 font-bold">
                            {(user.full_name || 'U').charAt(0)}
                          </div>
                        )}
                      </div>
                    </div>
                    {/* Availability Dot */}
                    <div 
                      className={cn(
                        "absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#111] z-10",
                        user.is_active ? "bg-green-500" : "bg-gray-500"
                      )}
                    />
                  </div>

                  <div className="flex flex-col overflow-hidden w-full">
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-bold text-white group-hover:text-[#00E5FF] transition-colors truncate max-w-[140px]">
                        {user.full_name || 'Developer'}
                      </span>
                      <VerifiedBadge 
                        tier={user.subscription_tier} 
                        isAdmin={user.is_admin} 
                        isVerified={user.is_verified}
                        size="sm" 
                      />
                    </div>
                    
                    <div className="flex items-center gap-2 mt-0.5">
                       <span className="text-[10px] text-gray-400 font-medium truncate opacity-60">
                         {user.tagline || 'Technical Mind'}
                       </span>
                    </div>

                    <div className="flex items-center gap-2 mt-1.5">
                       <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-white/5 border border-white/5" style={{ color: userAccent }}>
                         {user.primary_domain || 'Developer'}
                       </span>
                    </div>
                  </div>
                </div>

                <Link href={`/profile/${user.id}`} className="shrink-0 ml-2">
                  <button 
                    className="w-10 h-10 rounded-xl bg-white/5 border border-white/5 hover:bg-[#00E5FF] hover:text-[#0a0a0c] hover:border-transparent flex items-center justify-center transition-all duration-300"
                  >
                    <ArrowUpRight className="w-4 h-4" />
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

