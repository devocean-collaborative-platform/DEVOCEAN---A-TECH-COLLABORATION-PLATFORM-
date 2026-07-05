'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import Image from 'next/image'
import { 
  Search, 
  Bell, 
  ChevronDown, 
  Menu, 
  X,
  Settings,
  ShieldAlert,
  Flag,
  User as UserIcon,
  ChevronRight,
  LogIn,
  Home,
  Briefcase,
  MessageSquare,
  Users as UsersIcon,
  LayoutDashboard,
  Send,
  Layers
} from 'lucide-react'
import { SignInButton, UserButton, useAuth, useUser } from '@clerk/nextjs'
import { cn } from '@/lib/utils/cn'
import { motion, AnimatePresence } from 'framer-motion'
import { ProfessionDropdown } from './ProfessionDropdown'
import { Logo } from '../ui/Logo'
import { useNotificationStore } from '@/store/useNotificationStore'
import { useUserStore } from '@/store/useUserStore'
import { useHydrateNotifications } from '@/lib/realtime/useHydrateNotifications'
import { useNotifications } from '@/lib/realtime/useNotifications'
import { DOMAINS } from '@/constants/domains'
import dynamic from 'next/dynamic'
import { useQuery } from '@tanstack/react-query'

const SearchBar = dynamic(() => import('./SearchBar').then(mod => mod.SearchBar), { ssr: false })
const NotificationBell = dynamic(() => import('@/components/notifications/NotificationBell').then(mod => mod.NotificationBell), { ssr: false })
const FeedbackModal = dynamic(() => import('@/components/feedback/FeedbackModal').then(mod => mod.FeedbackModal), { ssr: false })
// Removed AnimatedIcon import

export function Navbar() {
  const pathname = usePathname()
  const { user } = useUser()
  const { isSignedIn, userId } = useAuth()
  
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSearchExpanded, setIsSearchExpanded] = useState(false)
  const [isProfessionHovered, setIsProfessionHovered] = useState(false)
  const [isProfessionExpanded, setIsProfessionExpanded] = useState(false)
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false)
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  
  // User profile and admin status from store
  const { profile, isAdmin, adminLevel } = useUserStore()

  // Real-time notifications setup
  const { notifications } = useNotificationStore()
  const supabaseId = useHydrateNotifications(userId)
  useNotifications({ userId: supabaseId })

  // User domain and active domain
  const userDomainId = profile?.primary_domain || (user?.publicMetadata?.primary_domain as string)
  const activeDomain = DOMAINS.find(d => 
    d.id === userDomainId || d.name === userDomainId
  )

  // Pending Proposals Count
  const { data: pendingData } = useQuery({
    queryKey: ['hub-pending-count', userId],
    queryFn: async () => {
      const res = await fetch('/api/expertise-hub/owner-pending-count')
      if (!res.ok) return { count: 0 }
      return res.json()
    },
    enabled: !!userId,
    staleTime: 60000,
    refetchInterval: 60000,
  })
  const hasPendingProposals = pendingData?.count > 0;

  // Hydration state to prevent flickering
  const [isHydrated, setIsHydrated] = useState(false)
  useEffect(() => {
    setIsHydrated(true)
  }, [])

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Lock body scroll when menu is open
  useEffect(() => {
    document.body.style.overflow = (isMobileMenuOpen || isSearchExpanded) ? 'hidden' : 'unset'
    return () => { document.body.style.overflow = 'unset' }
  }, [isMobileMenuOpen, isSearchExpanded])

  const getNavItems = () => {
    const base = [
      { name: 'Home', href: '/' },
      { name: 'Profession', href: '/profession', hasDropdown: true },
      { name: 'Opinions', href: '/opinions' },
      { name: 'Active Teams', href: '/active-team' },
    ]

    if (!isHydrated) return base

    let navigation = [...base]
    const role = profile?.user_role || user?.publicMetadata?.role

    if (role === 'client') {
      navigation = [
        ...base,
        { name: 'Client Portal', href: '/client-portal' },
        { name: 'Expertise Hub', href: '/expertise-hub' },
        { name: 'Client Profile', href: '/profile' },
      ]
    } else if (role === 'developer') {
      // Developer navigation
      navigation = [
        ...base,
        { name: 'Client Reach', href: '/client-reach' },
        { name: 'Expertise Hub', href: '/expertise-hub' },
        { name: 'Profile', href: '/profile' },
      ]
    }

    return navigation
  }

  const navigation = getNavItems()

  return (
    <>
      <header
        suppressHydrationWarning
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-500 border-b',
          isScrolled 
            ? 'bg-black h-[60px] md:h-[72px] border-white/10 shadow-lg' 
            : 'bg-black h-[64px] md:h-[80px] border-white/5'
        )}
      >
        <div className="max-w-[1536px] mx-auto h-full px-4 md:px-8 flex items-center">
          
          {/* LEFT SIDE: LOGO */}
          <div className="flex-1 flex justify-start">
            <Link href="/" className="flex items-center gap-2 group relative z-50">
               <Logo size="md" />
            </Link>
          </div>

          {/* CENTER: NAV ITEMS */}
          {isSignedIn && (
            <div className={cn(
              "hidden lg:flex flex-none justify-center px-4 transition-all duration-300",
              isSearchFocused ? "opacity-0 scale-95 pointer-events-none w-0 overflow-hidden px-0" : "opacity-100 scale-100"
            )}>
              <motion.nav 
                className="flex items-center gap-2 xl:gap-3"
              >
              {navigation.map((item) => {
                const isActive = pathname === item.href || (item.href !== '/' && pathname?.startsWith(item.href))
                const isProfession = item.name === 'Profession'

                return (
                  <div 
                    key={item.name} 
                    className="relative group/nav"
                    onMouseEnter={() => {
                      if (isProfession) setIsProfessionHovered(true)
                    }}
                    onMouseLeave={() => {
                      if (isProfession) setIsProfessionHovered(false)
                    }}
                  >
                    <Link 
                      href={item.href}
                      prefetch={true}
                      className={cn(
                        'relative font-lexend font-bold text-[13px] xl:text-[14px] transition-all py-2 px-3 rounded-full flex items-center gap-2 z-10 whitespace-nowrap group overflow-hidden',
                        isActive ? 'text-white' : 'text-zinc-400 group-hover:text-white'
                      )}
                    >
                      {item.name}
                      {item.name === 'Expertise Hub' && hasPendingProposals && (
                        <div className="absolute top-1 right-1 w-[6px] h-[6px] rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
                      )}
                      {isProfession && <ChevronDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100 ml-0.5" />}
                      
                      {isActive && (
                        <motion.div
                          layoutId="nav-active"
                          className={cn(
                            "absolute inset-0 rounded-full -z-10",
                            "bg-cyan-500/10 border border-cyan-500/30 shadow-[0_0_15px_rgba(34,211,238,0.15)] overflow-hidden"
                          )}
                          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                        >
                          {/* Aqua Shiny Highlight Effect */}
                          <motion.div 
                            className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-300/30 to-transparent -skew-x-12"
                            initial={{ x: '-100%' }}
                            animate={{ x: '200%' }}
                            transition={{ 
                              duration: 2.5, 
                              repeat: Infinity, 
                              repeatDelay: 0.5,
                              ease: "easeInOut" 
                            }}
                          />
                        </motion.div>
                      )}
                      
                      <motion.div
                        className="absolute inset-0 bg-white/[0.03] rounded-full -z-10 opacity-0 group-hover/nav:opacity-100 transition-opacity"
                        initial={false}
                      />
                    </Link>

                    {isProfession && (
                      <ProfessionDropdown 
                        isOpen={isProfessionHovered} 
                        onMouseEnter={() => setIsProfessionHovered(true)}
                        onMouseLeave={() => setIsProfessionHovered(false)}
                      />
                    )}
                  </div>
                )
              })}
            </motion.nav>
          </div>
          )}

          {/* RIGHT SIDE ACTIONS */}
          <div className="flex-1 flex items-center justify-end">

            {/* Desktop Search — fixed wrapper prevents icons from shifting when search expands */}
            {isSignedIn && (
              <div className="hidden xl:block relative w-40 h-10 mr-3 shrink-0">
                <div className="absolute right-0 top-1/2 -translate-y-1/2 z-[100]">
                  <SearchBar onFocusChange={setIsSearchFocused} />
                </div>
              </div>
            )}

            {/* ALL ICONS — shrink-0 so they NEVER move when search expands */}
            <div className="flex shrink-0 items-center gap-3 sm:gap-4">

              {/* Mobile Search Toggle */}
              {isSignedIn && (
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSearchExpanded(true);
                  }}
                  className="xl:hidden p-2 transition-colors relative z-[60] text-zinc-400 hover:text-white"
                  aria-label="Toggle Search"
                >
                  <Search className="w-5 h-5" />
                </button>
              )}

              {/* Notification Bell */}
              {isSignedIn && (
                <NotificationBell notifications={notifications} />
              )}

              {/* Feedback & Report Issue (Desktop only) */}
              {(isHydrated && !isAdmin && isSignedIn) && (
                <button 
                  onClick={() => setIsFeedbackModalOpen(true)}
                  className="hidden xl:flex p-2 text-zinc-400 hover:text-white transition-all"
                  title="Feedback & Report Issue"
                >
                  <Flag className="w-5 h-5" />
                </button>
              )}

              {/* Admin (Desktop/Tablet 12" only) */}
              {(isHydrated && isAdmin) && (
                <Link
                  href="/admin"
                  className="hidden lg:flex items-center justify-center p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 hover:bg-blue-500/20 transition-all"
                >
                  <ShieldAlert className="w-5 h-5" />
                </Link>
              )}

              {/* Settings (Desktop only) */}
              {isSignedIn && (
                <Link 
                  href="/settings"
                  className="hidden xl:flex p-2 text-zinc-400 hover:text-white transition-all"
                >
                  <Settings className="w-5 h-5" />
                </Link>
              )}

              {/* User Button (Avatar) or Login Button */}
              <div className={cn("items-center gap-4", isSignedIn ? "hidden xl:flex" : "flex")}>
                {isSignedIn ? (
                  <div className="w-9 h-9 relative rounded-full">
                    <UserButton />
                  </div>
                ) : (
                  <Link href="/sign-in" className="ml-4">
                    <button suppressHydrationWarning className="relative px-3 py-1.5 text-[11px] font-bold font-lexend text-white rounded-[6px] overflow-hidden flex items-center gap-2 transition-all duration-200 active:translate-y-[1px] group whitespace-nowrap bg-gradient-to-b from-[#2563eb] to-[#1e40af] shadow-[0_4px_12px_rgba(37,99,235,0.4),0_1px_0_rgba(255,255,255,0.1)_inset,0_-1px_0_rgba(0,0,0,0.3)_inset] border border-blue-400/20 hover:shadow-[0_6px_16px_rgba(37,99,235,0.6),0_1px_0_rgba(255,255,255,0.2)_inset] hover:from-[#3b82f6] hover:to-[#2563eb]">
                      {/* top sheen */}
                      <span className="absolute inset-x-0 top-0 h-[40%] bg-gradient-to-b from-white/10 to-transparent rounded-t-[6px] pointer-events-none" />
                      <LogIn className="w-3 h-3 opacity-90 relative z-10" />
                      <span className="relative z-10">Log In</span>
                    </button>
                  </Link>
                )}
              </div>

              {/* Hamburger Button - Below 1280px */}
              {isSignedIn && (
                <button 
                  className="xl:hidden p-2 text-zinc-400 hover:text-white z-50"
                  onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                >
                  {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              )}

            </div>{/* end shrink-0 icons */}
          </div>
        </div>
      </header>

      {/* SEARCH EXPANSION (Slide down) */}
      <AnimatePresence>
        {isSearchExpanded && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSearchExpanded(false)}
              className="fixed inset-0 bg-black/60 z-[60]"
            />
            <motion.div
              initial={{ y: -100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -100, opacity: 0 }}
              className="fixed top-0 left-0 right-0 bg-[#0B0B10] border-b border-white/10 z-[110] px-4 py-2 flex items-center min-h-[52px]"
            >
              <div className="flex-1 relative">
                <SearchBar 
                  isMobile={true} 
                  onResultClick={() => setIsSearchExpanded(false)} 
                />
              </div>
              <button 
                onClick={() => setIsSearchExpanded(false)}
                className="p-2 text-zinc-400 hover:text-white shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {isMobileMenuOpen && (
          <div className="xl:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              data-lenis-prevent
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] lg:hidden"
            />
            
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              data-lenis-prevent
              className="fixed top-0 right-0 h-[100dvh] w-screen md:w-[320px] bg-[#0B0B10] z-[100] flex flex-col border-l border-white/10 shadow-2xl"
            >
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 text-zinc-400 hover:text-white transition-all"
              >
                <X className="w-5 h-5" />
              </button>
              {/* TOP SECTION: User Profile Strip (Signed In) OR Login Card (Signed Out) */}
              {isSignedIn ? (
                <div className="pt-12 pb-5 px-5 border-b border-white/10 flex items-center gap-3 bg-[#13131A]">
                  <div className="relative shrink-0">
                    <div className="w-12 h-12 rounded-full overflow-hidden flex items-center justify-center bg-[#13131A]">
                      <UserButton 
                        appearance={{
                          elements: {
                            userButtonAvatarBox: "w-12 h-12",
                            userButtonTrigger: "w-12 h-12 focus:shadow-none focus:outline-none p-0 flex items-center justify-center",
                            userButtonAvatarImage: "w-full h-full object-cover"
                          }
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-lexend font-bold text-[14px] text-white truncate leading-tight">
                      {user?.fullName || 'DEVOCEAN User'}
                    </span>
                    {activeDomain ? (
                      <span className="font-mono text-[11px] text-blue-600 font-semibold truncate leading-tight mt-0.5">
                        {activeDomain.name}
                      </span>
                    ) : (
                      <span className="font-mona text-[10px] text-zinc-400 uppercase tracking-widest mt-0.5">
                        No domain set
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="pt-12 pb-6 px-6 border-b border-white/10">
                  <SignInButton mode="modal">
                    <button className="w-full flex items-center gap-4 p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 group active:scale-[0.98] transition-all">
                      <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center group-hover:bg-blue-500/30 transition-colors">
                        <UserIcon className="w-6 h-6 text-blue-400" />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="font-lexend font-bold text-[16px] text-white">Sign In</span>
                        <span className="text-[10px] text-zinc-400 uppercase tracking-[0.2em] font-mona font-bold">Access DEVOCEAN</span>
                      </div>
                    </button>
                  </SignInButton>
                </div>
              )}

              <div 
                className="flex-1 overflow-y-auto custom-scrollbar px-6 py-4 flex flex-col overscroll-contain scroll-smooth"
                style={{ WebkitOverflowScrolling: 'touch' }}
              >
                {/* MOBILE SEARCH (Visible only if not in top bar) */}<div className="mb-6 xl:hidden">
                  <SearchBar />
                </div>

                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center gap-4 px-4 py-4 rounded-2xl bg-brand-cyan/5 border border-brand-cyan/20 text-brand-cyan mb-4 group active:scale-[0.98] transition-all"
                  >
                    <div className="w-10 h-10 rounded-xl bg-brand-cyan/10 flex items-center justify-center">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-lexend font-bold text-[15px]">Admin Portal</span>
                      <span className="text-[10px] uppercase tracking-widest opacity-60">Management Console</span>
                    </div>
                  </Link>
                )}

                {navigation.map((item) => {
                  const isActive = pathname === item.href
                  const isProfession = item.name === 'Profession'

                  if (isProfession) {
                    return (
                      <div key={item.name} className="flex flex-col border-b border-white/5">
                        <button
                          onClick={() => setIsProfessionExpanded(!isProfessionExpanded)}
                          className={cn(
                            "flex items-center gap-3.5 py-4 transition-colors",
                            isProfessionExpanded ? "text-brand-purple" : "text-[#A0A0A0] hover:text-white"
                          )}
                        >
                          <span className={cn(
                            "text-[16px] font-lexend font-medium",
                            isActive && "text-white"
                          )}>Profession</span>
                          <ChevronDown className={cn("w-4 h-4 transition-transform", isProfessionExpanded && "rotate-180")} />
                        </button>
                        
                        <AnimatePresence>
                          {isProfessionExpanded && (
                            <motion.div 
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden bg-white/[0.02] rounded-xl mb-4"
                            >
                              {DOMAINS.map((domain) => (
                                <Link
                                  key={domain.id}
                                  href={`/profession/${domain.id}`}
                                  onClick={() => setIsMobileMenuOpen(false)}
                                  className="flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-all group"
                                >
                                  <span className="font-mono text-[13px] text-[#A0A0A0] group-hover:text-white">
                                    {domain.name}
                                  </span>
                                  <ChevronRight className="w-3 h-3 text-white/10 group-hover:text-brand-purple" />
                                </Link>
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )
                  }

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      prefetch={true}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={cn(
                        "flex items-center gap-4 py-4 border-b border-white/5 transition-all relative group",
                        isActive ? "text-white" : "text-[#A0A0A0] hover:text-white"
                      )}
                    >
                      {isActive && (
                        <motion.div 
                          layoutId="activeIndicator"
                          className="absolute left-[-24px] top-4 bottom-4 w-[3px] bg-brand-purple" 
                        />
                      )}
                      {item.name === 'Expertise Hub' && <Layers className="w-5 h-5 text-zinc-400 shrink-0" />}
                      <span className="text-[16px] font-lexend font-medium">{item.name}</span>
                      {item.name === 'Expertise Hub' && hasPendingProposals && (
                        <div className="w-[6px] h-[6px] rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)] ml-auto shrink-0" />
                      )}
                    </Link>
                  )
                })}

                {!isSignedIn && (
                  <Link href="/sign-in" onClick={() => setIsMobileMenuOpen(false)}>
                    <button suppressHydrationWarning className="flex items-center gap-4 py-4 border-b border-white/5 transition-all text-[#A0A0A0] hover:text-white group w-full text-left">
                      <div className="w-5 h-5 flex items-center justify-center">
                        <LogIn className="w-5 h-5 text-brand-purple" />
                      </div>
                      <span className="text-[16px] font-lexend font-medium">Log In</span>
                    </button>
                  </Link>
                )}

                <div className="p-6 mt-auto space-y-3">
                  <Link
                    href="/settings"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full flex items-center gap-3 px-4 py-3.5 rounded-[10px] bg-gradient-to-br from-[#222] via-[#000] to-[#1A1A1A] border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_12px_rgba(0,0,0,0.8)] transition-transform active:scale-[0.98]"
                  >
                    <Settings className="w-[18px] h-[18px] text-[#A0A0A0]" />
                    <span className="font-lexend font-medium text-[14px] text-white">Settings</span>
                  </Link>

                  <button
                    onClick={() => {
                      setIsFeedbackModalOpen(true)
                      setIsMobileMenuOpen(false)
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3.5 rounded-[10px] bg-gradient-to-br from-[#222] via-[#000] to-[#1A1A1A] border border-red-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_12px_rgba(0,0,0,0.8)] transition-transform active:scale-[0.98]"
                  >
                    <Flag className="w-[18px] h-[18px] text-red-500/50" />
                    <span className="font-lexend font-medium text-[14px] text-[#A0A0A0]">Feedback & Report Issue</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <FeedbackModal 
        isOpen={isFeedbackModalOpen} 
        onClose={() => setIsFeedbackModalOpen(false)} 
      />
    </>
  )
}

