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
  LogIn
} from 'lucide-react'
import { SignInButton, UserButton, useAuth, useUser } from '@clerk/nextjs'
import { cn } from '@/lib/utils/cn'
import { motion, AnimatePresence } from 'framer-motion'
import { ProfessionDropdown } from './ProfessionDropdown'
import { NotificationBell } from '@/components/notifications/NotificationBell'
import { useNotificationStore } from '@/store/useNotificationStore'
import { useUserStore } from '@/store/useUserStore'
import { useHydrateNotifications } from '@/lib/realtime/useHydrateNotifications'
import { useNotifications } from '@/lib/realtime/useNotifications'
import { SearchBar } from './SearchBar'
import { DOMAINS } from '@/constants/domains'
import { FeedbackModal } from '@/components/feedback/FeedbackModal'

export function Navbar() {
  const pathname = usePathname()
  const { user } = useUser()
  const { isSignedIn, userId } = useAuth()
  
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isSearchExpanded, setIsSearchExpanded] = useState(false)
  const [isProfessionHovered, setIsProfessionHovered] = useState(false)
  const [isProfessionExpanded, setIsProfessionExpanded] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false)
  const [isSearchFocused, setIsSearchFocused] = useState(false)

  // User profile from store
  const { profile } = useUserStore()

  // Real-time notifications setup
  const { notifications } = useNotificationStore()
  const supabaseId = useHydrateNotifications(userId)
  useNotifications({ userId: supabaseId })

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Check admin status
  useEffect(() => {
    if (!isSignedIn) {
      setIsAdmin(false)
      return
    }
    const checkAdmin = async () => {
      try {
        const res = await fetch('/api/admin/check')
        if (res.ok) {
          const data = await res.json()
          setIsAdmin(data.isAdmin)
        }
      } catch (err) {
        console.warn('Admin check failed:', err)
      }
    }
    checkAdmin()
  }, [isSignedIn])

  // Lock body scroll when menu is open
  useEffect(() => {
    document.body.style.overflow = (isMobileMenuOpen || isSearchExpanded) ? 'hidden' : 'unset'
    return () => { document.body.style.overflow = 'unset' }
  }, [isMobileMenuOpen, isSearchExpanded])

  const baseNavigation = [
    { name: 'Home', href: '/' },
    { name: 'Profession', href: '/profession', hasDropdown: true },
    { name: 'Opinions', href: '/opinions' },
    { name: 'Active Teams', href: '/active-team' },
  ]

  let navigation = [...baseNavigation]

  if (profile?.user_role === 'client') {
    navigation = [
      { name: 'Home', href: '/' },
      { name: 'Profession', href: '/profession', hasDropdown: true },
      { name: 'Opinions', href: '/opinions' },
      { name: 'Active Teams', href: '/active-team' },
      { name: 'Client Portal', href: '/client-portal' },
      { name: 'Client Profile', href: '/profile' },
    ]
  } else {
    // Developer navigation
    navigation = [
      ...baseNavigation,
      { name: 'Client Reach', href: '/client-reach' },
      { name: 'Profile', href: '/profile' },
    ]
  }

  // Add Admin Portal to navigation if user is admin
  if (isAdmin) {
    navigation.splice(1, 0, { name: 'Admin Portal', href: '/admin' })
  }

  const userDomainId = profile?.primary_domain || (user?.publicMetadata?.primary_domain as string)
  
  const activeDomain = DOMAINS.find(d => 
    d.id === userDomainId || d.name === userDomainId
  )

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b',
          isScrolled 
            ? 'bg-[#0A0A0A]/80 backdrop-blur-md h-[52px] md:h-[60px] border-white/5' 
            : 'bg-transparent h-[60px] md:h-[72px] border-transparent'
        )}
      >
        <div className="max-w-[1440px] mx-auto h-full px-6 md:px-12 flex items-center justify-between">
          
          {/* LOGO */}
          <Link href="/" className="flex items-center gap-2 group relative z-50">
            <div className="relative w-6 h-6 md:w-8 md:h-8 transition-transform group-hover:scale-105">
              <Image 
                src="/devsynqlogo.png" 
                alt="DEVSYNQ Logo" 
                width={32} 
                height={32} 
                className="object-contain drop-shadow-[0_0_10px_rgba(123,47,255,0.4)]"
              />
            </div>
            <span className="font-michroma text-[16px] md:text-[18px] tracking-tight text-white uppercase" style={{ letterSpacing: '0.05em' }}>
              DEVSYNQ
            </span>
          </Link>

          {/* DESKTOP & TABLET 12" NAVBAR ITEMS */}
          <div className="hidden lg:flex flex-1 justify-center px-2">
            <motion.nav 
              className="flex items-center gap-1 xl:gap-2"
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
                    className={cn(
                      'relative font-lexend font-medium text-[13px] xl:text-[14px] transition-all py-1.5 px-2.5 rounded-full flex items-center gap-1.5 z-10 whitespace-nowrap',
                      isActive ? 'text-white' : 'text-white/50 hover:text-white'
                    )}
                  >
                    {item.name}
                    {isProfession && <ChevronDown className="w-3.5 h-3.5 opacity-40 group-hover:opacity-100" />}
                    
                    {isActive && (
                      <motion.div
                        layoutId="nav-active"
                        className="absolute inset-0 bg-white/10 backdrop-blur-md rounded-full -z-10 shadow-[0_0_15px_rgba(255,255,255,0.1)] border border-white/10"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                      />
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

          {/* RIGHT SIDE ACTIONS */}
          <div className="flex items-center gap-2 md:gap-4">
            
            {/* Search - Desktop vs Tablet/Mobile */}
            {/* Desktop Search */}
            <div className="hidden xl:block">
              <SearchBar onFocusChange={setIsSearchFocused} />
            </div>

            {/* Mobile Search Toggle */}
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setIsSearchExpanded(true);
              }}
              className="xl:hidden p-2 text-white/60 hover:text-white transition-colors relative z-[60]"
              aria-label="Toggle Search"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Notification Bell */}
            {isSignedIn && (
              <NotificationBell notifications={notifications} />
            )}

            {/* Feedback & Report Issue (Desktop only) */}
            {(!isAdmin && isSignedIn) && (
              <button 
                onClick={() => setIsFeedbackModalOpen(true)}
                className="hidden xl:flex p-2 text-white/60 hover:text-white transition-all"
                title="Feedback & Report Issue"
              >
                <Flag className="w-5 h-5" />
              </button>
            )}

            {/* Admin (Desktop/Tablet 12" only) */}
            {isAdmin && (
              <Link
                href="/admin"
                className="hidden lg:flex items-center justify-center p-2 rounded-xl bg-brand-cyan/5 border border-brand-cyan/20 text-brand-cyan hover:bg-brand-cyan/10 transition-all"
              >
                <ShieldAlert className="w-5 h-5" />
              </Link>
            )}

            {/* Settings (Desktop only) */}
            {isSignedIn && (
              <Link 
                href="/settings"
                className="hidden xl:flex p-2 text-white/60 hover:text-white transition-all"
              >
                <Settings className="w-5 h-5" />
              </Link>
            )}

            {/* User Button (Avatar) - Desktop only (>= 1280px) */}
            <div className="hidden xl:flex items-center gap-2">
              {isSignedIn ? (
                <div className="w-8 h-8 relative rounded-full ring-1 ring-white/10 p-0.5">
                  <UserButton />
                </div>
              ) : (
                <SignInButton mode="modal">
                  <button className="px-5 py-2 text-[13px] font-bold font-lexend text-white bg-brand-purple rounded-full shadow-lg hover:bg-brand-purple/80 transition-all">
                    Join DevSynq
                  </button>
                </SignInButton>
              ) /* END isSignedIn */}
            </div>

            {/* Hamburger Button - Below 1280px */}
            <button 
              className="xl:hidden p-2 text-white z-50 ml-1"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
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
              className="fixed top-0 left-0 right-0 bg-[#0A0A0A] border-b border-white/10 z-[110] px-4 py-2 flex items-center min-h-[52px]"
            >
              <div className="flex-1 relative">
                <SearchBar 
                  isMobile={true} 
                  onResultClick={() => setIsSearchExpanded(false)} 
                />
              </div>
              <button 
                onClick={() => setIsSearchExpanded(false)}
                className="p-2 text-white/40 hover:text-white shrink-0"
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
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] lg:hidden"
            />
            
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 h-full w-screen md:w-[320px] bg-[#0A0A0A]/98 backdrop-blur-2xl z-[100] flex flex-col border-l border-white/10 shadow-2xl"
            >
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-white/5 text-white/40 hover:text-white transition-all"
              >
                <X className="w-5 h-5" />
              </button>
              {/* TOP SECTION: User Profile Strip (Signed In) OR Login Card (Signed Out) */}
              {isSignedIn ? (
                <div className="pt-12 pb-5 px-5 border-b border-white/5 flex items-center gap-3 bg-white/[0.02]">
                  <div className="relative shrink-0">
                    <div className="w-12 h-12 rounded-full overflow-hidden ring-2 ring-white/10 flex items-center justify-center bg-white/5">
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
                      {user?.fullName || 'DevSynq User'}
                    </span>
                    {activeDomain ? (
                      <span className="font-mono text-[11px] text-brand-cyan font-semibold truncate leading-tight mt-0.5">
                        {activeDomain.name}
                      </span>
                    ) : (
                      <span className="font-mona text-[10px] text-white/30 uppercase tracking-widest mt-0.5">
                        No domain set
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="pt-12 pb-6 px-6 border-b border-white/5">
                  <SignInButton mode="modal">
                    <button className="w-full flex items-center gap-4 p-4 rounded-2xl bg-brand-purple/10 border border-brand-purple/20 group active:scale-[0.98] transition-all">
                      <div className="w-12 h-12 rounded-xl bg-brand-purple/20 flex items-center justify-center group-hover:bg-brand-purple/30 transition-colors">
                        <LogIn className="w-6 h-6 text-brand-purple" />
                      </div>
                      <div className="flex flex-col text-left">
                        <span className="font-lexend font-bold text-[16px] text-white">Sign In</span>
                        <span className="text-[10px] text-[#A0A0A0] uppercase tracking-[0.2em] font-mona font-bold">Access DevSynq</span>
                      </div>
                    </button>
                  </SignInButton>
                </div>
              )}

              <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-4 flex flex-col">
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
                      <span className="text-[16px] font-lexend font-medium">{item.name}</span>
                    </Link>
                  )
                })}

                {!isSignedIn && (
                  <SignInButton mode="modal">
                    <button 
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center gap-4 py-4 border-b border-white/5 transition-all text-[#A0A0A0] hover:text-white group w-full text-left"
                    >
                      <div className="w-5 h-5 flex items-center justify-center">
                        <LogIn className="w-5 h-5 text-brand-purple" />
                      </div>
                      <span className="text-[16px] font-lexend font-medium">Log In</span>
                    </button>
                  </SignInButton>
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

