'use client'

import React, { useRef, useState } from 'react'
import Image from 'next/image'
import { 
  Zap,
  TrendingUp,
  Clock,
  Flame,
  Search,
  Hash,
  Monitor,
  Code,
  Rocket,
  Palette,
  Users,
  Wrench,
  Globe,
  Trophy,
  BrainCircuit,
  Newspaper,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  LayoutGrid,
  List,
  Plus,
  ExternalLink,
  Sun,
  Moon
} from 'lucide-react'
import { cn } from "@/lib/utils/cn"
import { OpinionsFeed } from '@/components/opinions/OpinionsFeed'
import { OpinionsRightSidebar } from '@/components/opinions/OpinionsRightSidebar'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'

const CreateOpinionModal = dynamic(
  () => import('@/components/opinions/CreateOpinionModal').then(m => m.CreateOpinionModal),
  { ssr: false }
)
import { useQuery } from '@tanstack/react-query'
import { useUser, SignInButton } from '@clerk/nextjs'
import Link from 'next/link'
import { useDebounce } from '@/hooks/useDebounce'
import { Skeleton } from '@/components/ui/Skeleton'

const CATEGORIES = [
  "Tech",
  "Project Learnings",
  "Growth Journey",
  "Opinions & Discussions",
  "Career & Guidance",
  "Startup & Business",
  "Collaboration Requests",
  "Resources & Tools",
  "Open Source",
  "Achievements",
  "Problem Solving",
  "Industry News"
]

const CATEGORY_ICONS: Record<string, any> = {
  "Tech": Monitor,
  "Project Learnings": Code,
  "Growth Journey": Rocket,
  "Opinions & Discussions": Hash,
  "Career & Guidance": Users,
  "Startup & Business": Globe,
  "Collaboration Requests": Wrench,
  "Resources & Tools": Zap,
  "Open Source": Palette,
  "Achievements": Trophy,
  "Problem Solving": BrainCircuit,
  "Industry News": Newspaper
}

// ── Icons Helper for Categories ──

export default function OpinionsFeedView() {
  const { user } = useUser()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [sortOption, setSortOption] = useState<'latest' | 'liked' | 'discussed' | 'saved'>('latest')
  const [category, setCategory] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [isDayMode, setIsDayMode] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const debouncedSearchQuery = useDebounce(searchQuery, 300)
  
  // Track scroll direction for mobile header
  const [isHeaderVisible, setIsHeaderVisible] = useState(true)
  const lastScrollYRef = useRef(0)
  const isHeaderVisibleRef = useRef(true)

  React.useEffect(() => {
    if (typeof window === 'undefined') return

      const handleScroll = () => {
        const currentScrollY = window.scrollY
        const wasHeaderVisible = isHeaderVisibleRef.current
        let nextHeaderVisible = wasHeaderVisible

        // Only apply scroll hiding on smaller devices (e.g. below xl breakpoint 1280px)
        if (window.innerWidth < 1280) {
          if (currentScrollY > lastScrollYRef.current && currentScrollY > 100) {
            // Scrolling down
            nextHeaderVisible = false
          } else if (currentScrollY < lastScrollYRef.current) {
            // Scrolling up
            nextHeaderVisible = true
          }
        } else {
          nextHeaderVisible = true // Always visible on desktop
        }

      lastScrollYRef.current = currentScrollY
      if (nextHeaderVisible !== wasHeaderVisible) {
        isHeaderVisibleRef.current = nextHeaderVisible
        setIsHeaderVisible(nextHeaderVisible)
      }
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Swipe logic removed

  const [lastSeen, setLastSeen] = useState<Record<string, string>>({})

  React.useEffect(() => {
    const stored = localStorage.getItem('DEVOCEAN_opinions_last_seen')
    if (stored) {
      try { setLastSeen(JSON.parse(stored)) } catch (e) {}
    }

    const handleSearchEvent = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      setSearchQuery(customEvent.detail)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    window.addEventListener('set-opinion-search', handleSearchEvent)
    return () => window.removeEventListener('set-opinion-search', handleSearchEvent)
  }, [])

  const { data: unreadCounts } = useQuery({
    queryKey: ['unreadOpinions', lastSeen],
    queryFn: async () => {
      const res = await fetch('/api/opinions/unread-counts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lastSeenByCategory: lastSeen })
      })
      if (!res.ok) return {}
      const json = await res.json()
      return json.counts || {}
    },
    enabled: true,
    refetchInterval: 30000 // Poll every 30s
  })

  const handleCategoryClick = (cat: string) => {
    setCategory(cat)
    if(window.innerWidth < 1280) setIsSidebarOpen(false)
    if (cat !== 'All') {
      const updated = { ...lastSeen, [cat]: new Date().toISOString() }
      setLastSeen(updated)
      localStorage.setItem('DEVOCEAN_opinions_last_seen', JSON.stringify(updated))
    }
  }

  const { data: myProfile, isLoading: isProfileLoading } = useQuery({
    queryKey: ['myProfile'],
    queryFn: async () => {
      const res = await fetch('/api/users/me?full=true')
      if (!res.ok) return null
      const json = await res.json()
      return json?.data ?? null
    },
    enabled: !!user?.id
  })

  const avatarUrl = myProfile?.avatar_url || user?.imageUrl || "https://www.gravatar.com/avatar/?d=mp"

  const panelClass = isDayMode
    ? "bg-white border border-gray-200 rounded-lg shadow-sm p-6 transition-all duration-300"
    : "bg-[#1A2028] rounded-md p-6 shadow-md border border-white/[0.03] transition-all duration-300"

  const renderSidebarContent = () => (
    <div className={cn("flex flex-col gap-6 w-full", isDayMode ? "text-gray-900" : "text-white")}>
      {/* User Mini Profile */}
      <div className={cn(panelClass, "flex flex-col items-center text-center")}>
        {isProfileLoading ? (
          <div className="w-full flex flex-col items-center">
            <Skeleton variant="circle" className={cn("w-16 h-16 mb-4", isDayMode ? "!bg-gray-100" : "!bg-white/5")} />
            <Skeleton className={cn("w-32 h-4 mb-2", isDayMode ? "!bg-gray-100" : "!bg-white/5")} />
            <Skeleton className={cn("w-full h-10 rounded-xl", isDayMode ? "!bg-gray-100" : "!bg-white/5")} />
          </div>
        ) : (
          <>
            <div className="relative mb-4">
              <div className={cn(
                "w-16 h-16 relative rounded-full overflow-hidden",
                isDayMode ? "border border-gray-200" : "p-1 shadow-inner bg-[#1A2028]"
              )}>
                <Image 
                  src={avatarUrl} 
                  alt="Profile" 
                  fill 
                  className="rounded-full object-cover" 
                  unoptimized
                />
              </div>
            </div>
            <h2 className={cn("font-bold text-base tracking-tight truncate w-full", isDayMode ? "text-gray-900" : "text-white")}>
              {myProfile?.full_name || user?.fullName || 'DEVOCEAN USER'}
            </h2>
            <p className={cn(
              "font-bold text-[9px] tracking-widest uppercase mt-1 mb-2",
              isDayMode ? "text-[#0A66C2]" : "text-purple-400"
            )}>
              {myProfile?.primary_profession || 'DEVOCEAN MEMBER'}
            </p>
            {(myProfile?.user_role === 'client' ? (myProfile?.client_profiles?.[0]?.position_in_company || (myProfile?.client_profiles as any)?.position_in_company || myProfile?.tagline || 'Client') : (myProfile?.tagline || myProfile?.primary_domain || 'Developer')) && (
              <p className={cn(
                "text-[10px] italic text-center w-full px-2 mb-3 font-medium leading-relaxed",
                isDayMode ? "text-gray-500" : "text-white/50"
              )}>
                "{myProfile?.user_role === 'client' ? (myProfile?.client_profiles?.[0]?.position_in_company || (myProfile?.client_profiles as any)?.position_in_company || myProfile?.tagline || 'Client') : (myProfile?.tagline || myProfile?.primary_domain || 'Developer')}"
              </p>
            )}

            {user && myProfile?.user_role !== 'client' ? (
              <button 
                onClick={() => setIsModalOpen(true)}
                className={cn(
                  "w-full py-3 rounded-lg font-bold flex items-center justify-center gap-2 text-[10px] tracking-widest uppercase h-11 transition-colors",
                  isDayMode
                    ? "bg-[#0A66C2] hover:bg-[#004182] text-white border border-[#0A66C2]"
                    : "bg-white/5 hover:bg-white/10 text-white border border-white/5"
                )}
              >
                <Plus className={cn("w-4 h-4", isDayMode ? "text-white" : "text-purple-400")} /> Share to Build Feed
              </button>
            ) : user ? (
              <button
                onClick={() => setIsModalOpen(true)}
                className={cn(
                  "mx-auto px-5 py-2.5 font-bold flex items-center justify-center gap-2 text-[10px] tracking-widest uppercase h-10 transition-all rounded-lg whitespace-nowrap",
                  isDayMode
                    ? "bg-[#0A66C2] hover:bg-[#004182] text-white border border-[#0A66C2]"
                    : "bg-gradient-to-b from-[#333] to-[#000] hover:from-[#444] hover:to-[#111] text-white border border-white/15 shadow-[0_5px_14px_rgba(0,0,0,0.8),0_1px_0_rgba(255,255,255,0.12)_inset,0_-2px_0_rgba(0,0,0,0.6)_inset] active:translate-y-[1px]"
                )}
              >
                <Plus className={cn("w-3.5 h-3.5", isDayMode ? "text-white" : "text-white/70")} /> Share Your Thoughts
              </button>
            ) : (
              <SignInButton mode="modal">
                <button suppressHydrationWarning className={cn(
                  "w-full py-3 rounded-lg font-bold flex items-center justify-center gap-2 text-[10px] tracking-widest h-11 transition-colors",
                  isDayMode
                    ? "bg-[#0A66C2] hover:bg-[#004182] text-white border border-[#0A66C2]"
                    : "bg-white/5 hover:bg-white/10 text-white border border-white/5"
                )}>
                  <Plus className={cn("w-4 h-4", isDayMode ? "text-white" : "text-purple-400")} /> Join
                </button>
              </SignInButton>
            )}
          </>
        )}
      </div>

      {/* Signal Types */}
      <div className={cn(panelClass)}>
        <h3 className={cn(
          "text-[10px] font-bold tracking-widest uppercase mb-4 px-1",
          isDayMode ? "text-gray-400" : "text-white/20"
        )}>Signal Types</h3>
        <div className="flex flex-col gap-1">
          {[
            { id: 'blocker', label: 'Blockers', color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/20' },
            { id: 'experiment', label: 'Experiments', color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20' },
            { id: 'co-builder', label: 'Looking for Co-builders', color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20' },
            { id: 'progress', label: 'Progress Drops', color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
            { id: 'build-log', label: 'Build Logs', color: 'text-purple-500', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
          ].map(sig => (
            <button
              key={sig.id}
              onClick={() => handleCategoryClick(sig.id)}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[11px] font-semibold transition-all w-full text-left border",
                category === sig.id
                  ? `${sig.bg} ${sig.color} ${sig.border}`
                  : isDayMode
                    ? "border-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    : "border-transparent text-white/40 hover:bg-white/[0.03] hover:text-white/70"
              )}
            >
              <span className={cn("w-2 h-2 rounded-full shrink-0", sig.bg, `border ${sig.border}`,
                category === sig.id ? sig.color : ''
              )} />
              {sig.label}
            </button>
          ))}
        </div>
      </div>

      {/* Categories */}
      <div className={cn(panelClass)}>
        <h3 className={cn(
          "text-[10px] font-bold tracking-widest uppercase mb-6 px-1",
          isDayMode ? "text-gray-400" : "text-white/20"
        )}>Topics</h3>
        <div className="flex flex-col gap-1.5">
          <button
            onClick={() => handleCategoryClick('All')}
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-lg text-[12px] transition-all w-full text-left",
              category === 'All'
                ? isDayMode
                  ? "bg-blue-50 text-[#0A66C2] font-bold"
                  : "bg-white/5 text-purple-400 font-bold"
                : isDayMode
                  ? "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                  : "text-white/40 hover:text-white/60 hover:bg-white/[0.02]"
            )}
          >
            <Globe className="w-4 h-4" /> All Signals
          </button>
          {CATEGORIES.map(cat => {
             const Icon = CATEGORY_ICONS[cat] || Hash;
             const count = unreadCounts?.[cat] || 0;
             return (
              <button 
                key={cat} 
                onClick={() => handleCategoryClick(cat)}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-lg text-[12px] transition-all w-full text-left truncate justify-between group",
                  category === cat
                    ? isDayMode
                      ? "bg-blue-50 text-[#0A66C2] font-bold"
                      : "bg-white/5 text-[#00D4FF] font-bold"
                    : isDayMode
                      ? "text-gray-700 hover:bg-gray-50"
                      : "text-white hover:bg-white/[0.02]"
                )}
              >
                <div className="flex items-center gap-3 truncate">
                  <Icon className="w-4 h-4 shrink-0" /> <span className="truncate">{cat}</span>
                </div>
                {count > 0 && category !== cat && (
                  <span className={cn(
                    "shrink-0 text-[9px] font-bold px-2 py-0.5 rounded-full border",
                    isDayMode
                      ? "bg-blue-50 text-[#0A66C2] border-blue-200"
                      : "bg-[#00D4FF]/20 text-[#00D4FF] border-[#00D4FF]/30 shadow-[0_0_10px_rgba(0,212,255,0.2)]"
                  )}>
                    {count}
                  </span>
                )}
              </button>
             )
          })}
        </div>
      </div>

      {/* ── Mobile/Tablet Only: Right Sidebar Content ── */}
      <div className="xl:hidden w-full">
        <OpinionsRightSidebar isDayMode={isDayMode} />
      </div>
    </div>
  )

  return (
    <div
      className={cn(
        "min-h-screen pt-0 font-lexend relative transition-colors duration-300",
        isDayMode ? "bg-[#FFFAEF] text-gray-900" : "dark bg-[#1A2028]"
      )}
    >
      <CreateOpinionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        profile={myProfile}
      />

      <div className="max-w-[1600px] mx-auto px-0 sm:px-6 2xl:px-24 relative flex gap-8 lg:gap-8 2xl:gap-6 items-start pt-[72px] justify-center 2xl:justify-center">
        
        {/* ── Overlay for Mobile Sidebar ── */}
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className={cn(
                "2xl:hidden fixed inset-0 backdrop-blur-[2px] z-[200]",
                isDayMode ? "bg-black/30" : "bg-black/60"
              )}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isSidebarOpen && (
            <motion.aside
              data-lenis-prevent
              initial={{ x: -400 }}
              animate={{ x: 0 }}
              exit={{ x: -400 }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className={cn(
                "2xl:hidden fixed left-0 top-0 h-screen w-[90vw] z-[210] p-6 pt-24 overflow-y-auto scroll-hide",
                isDayMode
                  ? "bg-white border-r border-gray-200 shadow-lg"
                  : "bg-[#1A2028] border-r border-white/5 shadow-[20px_0_40px_rgba(0,0,0,0.8)]"
              )}
            >
              {renderSidebarContent()}
            </motion.aside>
          )}
        </AnimatePresence>

        {/* ── Fixed Sidebar (Desktop only - 1536px+) ── */}
        <aside 
          data-lenis-prevent
          className="hidden 2xl:flex flex-col w-[320px] shrink-0 sticky top-[72px] h-[calc(100vh-72px)] overflow-y-auto scroll-hide pb-8 pt-4"
        >
          {renderSidebarContent()}
        </aside>

        {/* ── Main Feed ── */}
        <main 
          className={cn(
            "flex-1 min-w-0 transition-all duration-500 relative pt-[130px] xl:pt-4 max-w-[700px] 2xl:max-w-[600px]",
            isSidebarOpen && "blur-sm pointer-events-none 2xl:blur-0 2xl:pointer-events-auto"
          )}
        >
          {/* Feed Header / Controls - Fixed on Mobile, Sticky on Desktop */}
          <div className={cn(
            "fixed top-[60px] md:top-[72px] inset-x-0 z-[10] px-6 sm:px-8 pt-3 pb-3 xl:sticky xl:left-auto xl:right-auto xl:top-[72px] xl:z-[20] xl:px-4 xl:py-4 xl:mb-6 transition-all duration-300 rounded-b-3xl xl:rounded-xl",
            isDayMode
              ? "bg-white border-b border-gray-200 shadow-sm xl:bg-white"
              : "bg-[#1A2028]/80 backdrop-blur-3xl border-b border-white/[0.05] shadow-[0_10px_30px_rgba(0,0,0,0.9)] xl:bg-[#1A2028]/95",
            !isHeaderVisible && "-translate-y-[200%] xl:translate-y-0"
          )}>
            <div className="flex flex-col gap-3 xl:gap-5 max-w-[800px] 2xl:max-w-none mx-auto 2xl:mx-0">
              <div className="flex items-center gap-3">
               {/* Mobile Sidebar Toggle Profile Button */}
               <button 
                 onClick={() => setIsSidebarOpen(true)}
                 className="2xl:hidden w-10 h-10 rounded-full overflow-hidden shrink-0 border border-white/10"
               >
                 <Image src={avatarUrl} alt="Profile" width={40} height={40} className="w-full h-full object-cover" />
               </button>
               
               <div className="flex-1 relative group h-10">
                  <Search className={cn(
                    "absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4",
                    isDayMode ? "text-gray-400" : "text-white/20"
                  )} />
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Build Feed..." 
                    className={cn(
                      "w-full h-full rounded-full pl-11 pr-5 text-[13px] focus:outline-none transition-all",
                      isDayMode
                        ? "bg-gray-50 border border-gray-300 text-gray-900 placeholder-gray-400 focus:border-[#0A66C2]"
                        : "bg-white/[0.03] border border-white/5 text-white placeholder-white/20 focus:border-purple-500/30"
                    )}
                  />
               </div>
               
               <button
                  onClick={() => setIsDayMode(!isDayMode)}
                  className={cn(
                    "w-10 h-10 rounded-lg flex items-center justify-center transition-all shrink-0",
                    isDayMode
                      ? "bg-gray-100 border border-gray-200 text-gray-600 hover:text-gray-900"
                      : "bg-white/5 border border-white/5 text-white/40 hover:text-white"
                  )}
               >
                  {isDayMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
               </button>
            </div>

            {/* Scrollable Sort Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scroll-hide">
              {(['latest', 'liked', 'discussed', 'saved'] as const).map(opt => (
                <button
                 key={opt}
                 onClick={() => setSortOption(opt)}
                 className={cn(
                   "px-4 py-1.5 rounded-full text-[11px] font-bold font-mono tracking-widest uppercase transition-all whitespace-nowrap border",
                   sortOption === opt
                     ? isDayMode
                       ? "bg-[#0A66C2] text-white border-[#0A66C2] shadow-sm"
                       : "bg-white text-black border-white shadow-lg"
                     : isDayMode
                       ? "bg-white text-gray-600 border-gray-300 hover:border-gray-400"
                       : "bg-white/5 text-white/40 border-white/5 hover:border-white/10"
                 )}
                >
                  {opt}
                </button>
              ))}
            </div>
            </div>
          </div>

          <div className="w-full max-w-[800px] 2xl:max-w-none mx-auto 2xl:ml-0 xl:mx-0">
            <OpinionsFeed 
              sortOption={sortOption} 
              category={category} 
              searchQuery={debouncedSearchQuery} 
              isDayMode={isDayMode}
            />
          </div>
        </main>

        {/* ── Right Sidebar ── */}
        <aside 
          data-lenis-prevent
          className="hidden xl:flex flex-col w-[300px] 2xl:w-[320px] shrink-0 sticky top-[72px] h-[calc(100vh-72px)] overflow-y-auto scroll-hide pb-8 pt-4"
        >
          <OpinionsRightSidebar isDayMode={isDayMode} />
        </aside>

      </div>
    </div>
  )
}
