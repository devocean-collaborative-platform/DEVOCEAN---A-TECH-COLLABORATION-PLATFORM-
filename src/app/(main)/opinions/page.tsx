'use client'

import React, { useState } from 'react'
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

export default function OpinionsPage() {
  const { user } = useUser()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [sortOption, setSortOption] = useState<'latest' | 'liked' | 'discussed' | 'saved'>('latest')
  const [category, setCategory] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [isDayMode, setIsDayMode] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const debouncedSearchQuery = useDebounce(searchQuery, 300)

  const { data: myProfile, isLoading: isProfileLoading } = useQuery({
    queryKey: ['myProfile'],
    queryFn: async () => {
      const res = await fetch('/api/users/me')
      if (!res.ok) return null
      const json = await res.json()
      return json?.data ?? null
    },
    enabled: !!user?.id
  })

  const avatarUrl = myProfile?.avatar_url || user?.imageUrl || "https://www.gravatar.com/avatar/?d=mp"

  // Neumorphic Card classes
  const neumorphicClass = "bg-[#0a0a0a] rounded-[1.5rem] p-6 shadow-[8px_8px_16px_rgba(0,0,0,0.6),-4px_-4px_12px_rgba(255,255,255,0.02)] border border-white/[0.03] transition-all duration-300"

  const renderSidebarContent = () => (
    <div className="flex flex-col gap-6 w-full text-white">
      {/* User Mini Profile - NEUMORPHIC */}
      <div className={cn(neumorphicClass, "flex flex-col items-center text-center")}>
        {isProfileLoading ? (
          <div className="w-full flex flex-col items-center">
            <Skeleton variant="circle" className="w-16 h-16 mb-4 !bg-white/5" />
            <Skeleton className="w-32 h-4 mb-2 !bg-white/5" />
            <Skeleton className="w-full h-10 rounded-xl !bg-white/5" />
          </div>
        ) : (
          <>
            <div className="relative mb-4">
              <div className="w-16 h-16 relative rounded-full p-1 shadow-inner bg-[#0a0a0a] overflow-hidden">
                <Image 
                  src={avatarUrl} 
                  alt="Profile" 
                  fill 
                  className="rounded-full object-cover" 
                  unoptimized
                />
              </div>
            </div>
            <h2 className="text-white font-bold text-base tracking-tight truncate w-full">{myProfile?.full_name || user?.fullName || 'NEBULA USER'}</h2>
            <p className="text-purple-400 font-bold text-[9px] tracking-widest uppercase mt-1 mb-2">
              {myProfile?.primary_profession || 'NEBULA MEMBER'}
            </p>
            {myProfile?.tagline && (
              <p className="text-[10px] text-white/50 italic text-center w-full px-2 mb-3 font-medium leading-relaxed">
                "{myProfile.tagline}"
              </p>
            )}
            {/* Tech Stack */}
            {myProfile?.user_tech_stack && myProfile.user_tech_stack.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 mb-4 px-2">
                {myProfile.user_tech_stack.map((tech: any, i: number) => (
                  <span key={i} className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[8px] font-bold uppercase tracking-wider rounded border border-emerald-500/20">
                    {tech.tech || tech.tech_name || tech.name}
                  </span>
                ))}
              </div>
            )}
            {user ? (
              <button 
                onClick={() => setIsModalOpen(true)}
                className="w-full py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold flex items-center justify-center gap-2 border border-white/5 text-[10px] tracking-widest uppercase h-11 transition-colors"
              >
                <Plus className="w-4 h-4 text-purple-400" /> Share Opinion
              </button>
            ) : (
              <SignInButton mode="modal">
                <button className="w-full py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl font-bold flex items-center justify-center gap-2 border border-white/5 text-[10px] tracking-widest h-11 transition-colors">
                  <Plus className="w-4 h-4 text-purple-400" /> Join
                </button>
              </SignInButton>
            )}
          </>
        )}
      </div>

      {/* Categories */}
      <div className={cn(neumorphicClass)}>
        <h3 className="text-[10px] font-bold tracking-widest uppercase text-white/20 mb-6 px-1">Categories</h3>
        <div className="flex flex-col gap-1.5">
          <button
            onClick={() => { setCategory('All'); if(window.innerWidth < 1280) setIsSidebarOpen(false) }}
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-xl text-[12px] transition-all w-full text-left",
              category === 'All' ? "bg-white/5 text-purple-400 font-bold" : "text-white/40 hover:text-white/60 hover:bg-white/[0.02]"
            )}
          >
            <Globe className="w-4 h-4" /> All Opinions
          </button>
          {CATEGORIES.map(cat => {
             const Icon = CATEGORY_ICONS[cat] || Hash;
             return (
              <button 
                key={cat} 
                onClick={() => { setCategory(cat); if(window.innerWidth < 1280) setIsSidebarOpen(false) }}
                className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl text-[12px] transition-all w-full text-left truncate",
                  category === cat ? "bg-white/5 text-purple-400 font-bold" : "text-white/40 hover:text-white/60 hover:bg-white/[0.02]"
                )}
              >
                <Icon className="w-4 h-4" /> {cat}
              </button>
             )
          })}
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen pt-24 pb-20 font-lexend relative dark overflow-x-hidden">
      
      <CreateOpinionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        profile={myProfile}
      />

      {/* ── Sidebar Toggle Button (Mobile/Tablet Only) ── */}
      <div className="2xl:hidden fixed left-[12px] top-1/2 -translate-y-1/2 z-[300]">
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className={cn(
            "w-[32px] h-[64px] bg-gradient-to-r from-[#111] to-[#000] border-y border-r border-white/40 rounded-r-xl flex items-center justify-center cursor-pointer shadow-[3px_0_20px_rgba(255,255,255,0.25),inset_1px_1px_15px_rgba(255,255,255,0.3)] backdrop-blur-md group transition-all transform hover:scale-[1.05]",
          )}
        >
          {isSidebarOpen ? (
            <ChevronLeft className="w-5 h-5 text-white drop-shadow-[0_0_12px_rgba(255,255,255,1)] group-hover:drop-shadow-[0_0_15px_rgba(255,255,255,1)] transition-transform" />
          ) : (
            <ChevronRight className="w-5 h-5 text-white drop-shadow-[0_0_12px_rgba(255,255,255,1)] group-hover:drop-shadow-[0_0_15px_rgba(255,255,255,1)] transition-transform" />
          )}
        </button>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 relative flex gap-6 lg:gap-8 items-start">
        
        {/* ── Overlay for Mobile Sidebar ── */}
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="2xl:hidden fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[200]"
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isSidebarOpen && (
            <motion.aside
              initial={{ x: -400 }}
              animate={{ x: 0 }}
              exit={{ x: -400 }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="2xl:hidden fixed left-0 top-0 h-screen w-[90vw] bg-[#050505] border-r border-white/5 z-[210] p-6 pt-24 overflow-y-auto scroll-hide shadow-[20px_0_40px_rgba(0,0,0,0.8)]"
            >
              {renderSidebarContent()}
            </motion.aside>
          )}
        </AnimatePresence>

        {/* ── Fixed Sidebar (Desktop only - 1280px+) ── */}
        <aside className="hidden 2xl:flex flex-col w-[200px] shrink-0 sticky top-24 max-h-[85vh] overflow-y-auto scroll-hide">
          {renderSidebarContent()}
        </aside>

        {/* ── Main Feed ── */}
        <main 
          className={cn(
            "flex-1 min-w-0 transition-all duration-500 relative pt-[130px] xl:pt-0",
            isSidebarOpen && "blur-sm pointer-events-none 2xl:blur-0 2xl:pointer-events-auto"
          )}
        >
          {/* Feed Header / Controls - Fixed on Mobile, Sticky on Desktop */}
          <div className="fixed top-[60px] md:top-[72px] inset-x-0 z-[10] px-4 pt-3 pb-3 bg-[#050505]/80 backdrop-blur-3xl border-b border-white/[0.05] shadow-[0_10px_30px_rgba(0,0,0,0.9)] xl:static xl:sticky xl:top-24 xl:z-[10] xl:-mx-4 xl:px-4 xl:py-4 xl:bg-[#050505]/75 xl:mb-24">
            <div className="flex flex-col gap-3 xl:gap-5 max-w-[640px] mx-auto 2xl:mx-0">
              <div className="flex items-center gap-3">
               <div className="flex-1 relative group h-10">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                  <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search opinions..." 
                    className="w-full h-full bg-white/[0.03] border border-white/5 rounded-full pl-11 pr-5 text-[13px] text-white placeholder-white/20 focus:outline-none focus:border-purple-500/30 transition-all"
                  />
               </div>
               
               <button
                  onClick={() => setIsDayMode(!isDayMode)}
                  className="w-10 h-10 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-white/40 hover:text-white transition-all shrink-0"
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
                     ? "bg-white text-black border-white shadow-lg" 
                     : "bg-white/5 text-white/40 border-white/5 hover:border-white/10"
                 )}
                >
                  {opt}
                </button>
              ))}
            </div>
            </div>
          </div>

          <div className="w-full max-w-[640px] mx-auto 2xl:ml-0">
            <OpinionsFeed 
              sortOption={sortOption} 
              category={category} 
              searchQuery={debouncedSearchQuery} 
              isDayMode={isDayMode}
            />
          </div>
        </main>

        {/* ── Right Panel (Hidden below desktop) ── */}
        <aside className="hidden xl:flex flex-col w-[280px] shrink-0 sticky top-24 gap-6">
          <div className={cn(neumorphicClass)}>
             <h3 className="text-[10px] font-black tracking-widest uppercase text-white/20 mb-6 flex items-center gap-2">
               <TrendingUp className="w-3 h-3 text-purple-400" /> Trending Now
             </h3>
             <div className="flex flex-col gap-4">
               {['#WEB3', '#AIGovernance', '#RemoteOps', '#React19'].map(tag => (
                 <div key={tag} className="group cursor-pointer">
                    <p className="text-[12px] text-white/80 font-bold group-hover:text-purple-400 transition-colors uppercase tracking-wide">{tag}</p>
                    <p className="text-[9px] text-white/20 mt-1 uppercase font-mono tracking-tighter">Trending sharing today</p>
                 </div>
               ))}
             </div>
          </div>

          <div className={cn(neumorphicClass)}>
             <h3 className="text-[10px] font-black tracking-widest uppercase text-white/20 mb-6 font-lexend">Recent Activity</h3>
             <div className="flex flex-col gap-4 text-white">
               <div className="flex items-center gap-3">
                 <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center shrink-0 border border-white/5"><Clock className="w-3.5 h-3.5 text-blue-400" /></div>
                 <p className="text-[11px] text-white/50 leading-snug">New discussion in <span className="text-white">#Startup</span></p>
               </div>
               <div className="flex items-center gap-3">
                 <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center shrink-0 border border-white/5"><Flame className="w-3.5 h-3.5 text-amber-500" /></div>
                 <p className="text-[11px] text-white/50 leading-snug">Alex shared an insight</p>
               </div>
             </div>
          </div>
          
          <p className="text-[8px] text-white/10 uppercase tracking-[0.4em] font-black mt-4 text-center">Nebula Opinions Protocol v1.0</p>
        </aside>

      </div>
    </div>
  )
}
