'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Search, User, MessageSquare, Loader2, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { useDebounce } from '@/hooks/useDebounce'
import { cn } from '@/lib/utils/cn'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import { AnimatedIcon } from '@/components/ui/AnimatedIcon'

interface SearchUser {
  id: string
  full_name: string
  username: string
  avatar_url: string | null
  primary_profession?: string | null
  location?: string | null
  is_verified?: boolean
  github_verified?: boolean
}

interface SearchOpinion {
  id: string
  title: string | null
  body: string
  user_name: string
  user_id: string
}

interface SearchBarProps {
  isMobile?: boolean
  onResultClick?: () => void
  onFocusChange?: (isFocused: boolean) => void
}

export function SearchBar({ isMobile, onResultClick, onFocusChange }: SearchBarProps) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebounce(query, 300)
  
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  
  const [users, setUsers] = useState<SearchUser[]>([])
  const [opinions, setOpinions] = useState<SearchOpinion[]>([])
  
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.trim().length < 2) {
      setUsers([])
      setOpinions([])
      setIsLoading(false)
      return
    }

    const fetchSearch = async () => {
      setIsLoading(true)
      try {
        const res = await fetch(`/api/search-users-opinions?q=${encodeURIComponent(debouncedQuery.trim())}`)
        if (res.ok) {
          const data = await res.json()
          setUsers(data.users || [])
          setOpinions(data.opinions || [])
          setIsOpen(true)
        }
      } catch (err) {
        console.error(err)
      } finally {
        setIsLoading(false)
      }
    }

    fetchSearch()
  }, [debouncedQuery])

  const handleClear = () => {
    setQuery('')
    setUsers([])
    setOpinions([])
    setIsOpen(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (users.length === 1) {
        router.push(`/profile/${users[0].id}`)
        setIsOpen(false)
      } else if (users.length > 0) {
        // If multiple, just open the dropdown so they pick
        setIsOpen(true)
      } else if (opinions.length > 0) {
         setIsOpen(true)
      } else {
        setIsOpen(true)
      }
    }
  }

  return (
    <div className="relative group z-50 flex items-center" ref={containerRef}>
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
        {isLoading ? (
          <Loader2 className="h-4 w-4 text-brand-cyan animate-spin" />
        ) : (
          <AnimatedIcon src="https://cdn.lordicon.com/msoeawqm.json" size={20} colors="primary:#ffffff,secondary:#00e5ff" />
        )}
      </div>
      <input 
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          if (e.target.value.length > 1) setIsOpen(true)
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => {
           if (query.trim().length >= 2) setIsOpen(true)
           onFocusChange?.(true)
        }}
        onBlur={() => {
           onFocusChange?.(false)
        }}
        placeholder={isMobile ? "Find users or opinions..." : "Search users..."}
        className={cn(
          "transition-all duration-300 bg-white/5 border border-white/10 rounded-full py-1.5 pl-9 pr-8 text-sm font-mona text-white placeholder:text-white/40 outline-none focus:border-brand-cyan/50 focus:shadow-[0_0_15px_rgba(45,212,191,0.2)]",
          isMobile ? "w-full h-9" : "w-40 focus:w-64"
        )}
      />
      {query && (
        <button 
          onClick={handleClear}
          className="absolute right-2 p-1 rounded-full hover:bg-white/10 text-white/40 hover:text-white"
        >
          <X className="w-3 h-3" />
        </button>
      )}

      {/* DROPDOWN MENU */}
      {isOpen && query.trim().length >= 2 && (
        <div className={cn(
          "bg-[#0a0a0a] border border-white/10 rounded-xl shadow-2xl overflow-hidden backdrop-blur-xl z-[200]",
          isMobile 
            ? "fixed top-14 left-4 right-4 w-auto max-h-[70vh]" 
            : "absolute top-full right-0 md:left-0 md:right-auto mt-2 w-[340px]"
        )}>
          <div className="max-h-[400px] overflow-y-auto custom-scrollbar p-2 outline-none">
            
            {/* NO RESULTS */}
            {!isLoading && users.length === 0 && opinions.length === 0 && (
              <div className="p-4 text-center">
                <Search className="w-6 h-6 text-white/20 mx-auto mb-2" />
                <p className="text-white/60 font-mona text-sm">User is not in this platform yet.</p>
              </div>
            )}

            {/* USERS */}
            {users.length > 0 && (
              <div className="mb-2">
                <div className="px-3 py-1.5 text-xs font-bold text-white/30 uppercase tracking-wider font-jetbrains">
                  Users
                </div>
                {users.map(user => (
                  <button
                    key={user.id}
                    onClick={() => {
                      router.push(`/profile/${user.id}`)
                      setIsOpen(false)
                      onResultClick?.()
                    }}
                    className="w-full text-left px-3 py-2 flex items-center gap-3 hover:bg-white/5 rounded-lg transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-white/10 shrink-0">
                      {user.avatar_url ? (
                        <Image src={user.avatar_url} width={32} height={32} alt={user.full_name} className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-4 h-4 m-2 text-white/50" />
                      )}
                    </div>
                    <div className="flex flex-col overflow-hidden">
                      <span className="text-sm font-lexend text-white/90 group-hover:text-brand-cyan truncate flex items-center gap-1.5">
                        {user.full_name}
                        <VerifiedBadge isVerified={user.is_verified} isGithubVerified={user.github_verified} size="sm" showTooltip={false} />
                      </span>
                      <span className="text-xs font-mona text-white/40 truncate">
                        {user.primary_profession || `@${user.username}`}
                        {user.location && ` • ${user.location}`}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* OPINIONS */}
            {opinions.length > 0 && (
              <div>
                <div className="px-3 py-1.5 text-xs font-bold text-white/30 uppercase tracking-wider font-jetbrains">
                  Opinions
                </div>
                {opinions.map(opinion => (
                  <button
                    key={opinion.id}
                    onClick={() => {
                      // Navigate to the user's profile on the opinions tab
                      router.push(`/profile/${opinion.user_id}?tab=opinions`)
                      setIsOpen(false)
                      onResultClick?.()
                    }}
                    className="w-full text-left px-3 py-2 flex items-start gap-3 hover:bg-white/5 rounded-lg transition-colors group"
                  >
                    <div className="w-8 h-8 rounded-full bg-[#7B2FFF]/10 flex items-center justify-center shrink-0 border border-[#7B2FFF]/20">
                      <MessageSquare className="w-4 h-4 text-[#7B2FFF]" />
                    </div>
                    <div className="flex flex-col overflow-hidden">
                      <span className="text-sm font-lexend text-white/90 group-hover:text-[#7B2FFF] truncate">
                        {opinion.title || "Untitled Opinion"}
                      </span>
                      <span className="text-xs font-mona text-white/40 line-clamp-1 mt-0.5">
                        by {opinion.user_name} · {opinion.body?.substring(0, 40)}...
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  )
}

