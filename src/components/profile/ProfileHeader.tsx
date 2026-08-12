'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import Image from 'next/image'
import Link from 'next/link'
import { getDomainBySlug } from '@/constants/domains'
import { ShinyButton } from '@/components/ui/ShinyButton'
import {
  Star, Shield, Users, Github, Linkedin, Globe, Twitter,
  Edit3, Share2, Bookmark, Flag, MessageCircle, MessageSquare, CheckCircle,
  Activity, Zap, Rocket, Copy, Chrome, ChevronDown, Ban, ShieldAlert, Settings, Settings2, Pencil, Send
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { createClient } from '@/lib/supabase/client'
import { cn } from '@/lib/utils/cn'
import { toast } from 'sonner'
import { CollaborationButton } from '@/components/collaboration/CollaborationButton'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import { DirectMessageModal } from './DirectMessageModal'
import { useSearchParams } from 'next/navigation'
import { ProfileImageOverlay } from './ProfileImageOverlay'
import { useFollow } from '@/hooks/useFollow'
import { UserPlus, UserCheck, Search, UserMinus, MoreHorizontal, MoreVertical, X } from 'lucide-react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'

interface SubRating {
  label: string
  value: number
}

interface ProfileHeaderProps {
  profile: {
    id: string
    full_name: string
    avatar_url: string | null
    tagline: string | null
    about: string | null
    primary_domain: string | null
    primary_profession: string | null
    current_status: 'open' | 'in_team' | 'busy'
    github_url: string | null
    linkedin_url: string | null
    leetcode_url?: string | null
    portfolio_url: string | null
    twitter_url: string | null
    response_rate: number
    collab_count: number
    is_verified: boolean
    is_admin: boolean
    subscription_tier: string | null
    is_active: boolean
    is_banned: boolean
    is_suspended: boolean
    overall_rating: number
    review_count: number
    github_verified?: boolean
    github_stars?: number
    github_contributions?: number
    banner_url: string | null
    user_role?: 'developer' | 'client' | 'admin'
    follower_count?: number
    email?: string | null
    show_email_publicly?: boolean
    location?: string | null
  }
  isOwner: boolean
  currentUserId: string | undefined
  currentUserRole?: 'developer' | 'client' | 'admin'
  activeWorkspaceCount: number
  totalWorkspaceCount?: number
  projectCount: number
  opinionCount: number
}

const STATUS_CONFIG = {
  open: { label: 'Open to Collaborate', color: '#22C55E', dot: 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.8)]' },
  in_team: { label: 'In a Team', color: '#3B82F6', dot: 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.8)]' },
  busy: { label: 'Startup', color: '#F97316', dot: 'bg-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.8)]' },
}

const SUB_RATINGS: { label: string; key: string }[] = [
  { label: 'Communication', key: 'communication' },
  { label: 'Reliability', key: 'reliability' },
  { label: 'Technical', key: 'technical_skill' },
  { label: 'Teamwork', key: 'teamwork' },
  { label: 'Transparency', key: 'transparency' },
]

const formatUrl = (url: string | null | undefined) => {
  if (!url) return ''
  const sUrl = String(url).trim()
  if (sUrl.startsWith('http://') || sUrl.startsWith('https://')) return sUrl
  return `https://${sUrl}`
}

function StatusDropdown({ 
  currentStatus, 
  onStatusChange,
  trigger
}: { 
  currentStatus: keyof typeof STATUS_CONFIG;
  onStatusChange: (status: string) => void;
  trigger?: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = React.useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const config = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.open

  return (
    <div className="relative" ref={dropdownRef}>
      {trigger ? (
        <div onClick={() => setIsOpen(!isOpen)} className="cursor-pointer">
          {trigger}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="inline-flex items-center gap-2.5 text-[9px] uppercase tracking-[0.2em] font-medium px-4 py-3 rounded-xl bg-white/[0.03] border border-white/10 hover:bg-white/[0.08] transition-all shadow-[0_4px_20px_rgba(0,0,0,0.3)] group relative overflow-hidden whitespace-nowrap"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.02] to-transparent -translate-x-full group-hover:animate-shimmer" />
          <div className={cn("w-1.5 h-1.5 rounded-full relative z-10", config.dot)} />
          <span className="relative z-10" style={{ color: config.color }}>{config.label}</span>
          <ChevronDown className={cn("w-3 h-3 text-white/40 transition-transform duration-500 relative z-10", isOpen && "rotate-180")} />
        </button>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="absolute top-full left-0 mt-3 z-[100] min-w-[240px] bg-[#09090b]/95 backdrop-blur-2xl border border-white/[0.08] rounded-2xl shadow-[0_25px_60px_rgba(0,0,0,0.8),inset_0_1px_1px_rgba(255,255,255,0.05)] overflow-hidden p-2"
          >
            <div className="px-3 py-2 border-b border-white/[0.05] mb-1">
              <span className="text-[9px] font-black text-white/20 uppercase tracking-[0.25em]">Set Availability</span>
            </div>
            {(Object.entries(STATUS_CONFIG) as [keyof typeof STATUS_CONFIG, typeof STATUS_CONFIG.open][]).map(([key, val]) => (
              <button
                key={key}
                onClick={() => {
                  onStatusChange(key)
                  setIsOpen(false)
                }}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-3 rounded-xl transition-all duration-300 group/item",
                  currentStatus === key 
                    ? "bg-white/[0.05] shadow-[inset_0_0_1px_1px_rgba(255,255,255,0.05)]" 
                    : "hover:bg-white/[0.03]"
                )}
              >
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-2 h-2 rounded-full transition-transform duration-300 group-hover/item:scale-125", 
                    val.dot
                  )} />
                  <span className={cn(
                    "text-[11px] font-bold tracking-wide transition-colors duration-300",
                    currentStatus === key ? "text-white" : "text-white/40 group-hover/item:text-white"
                  )}>
                    {val.label}
                  </span>
                </div>
                {key === 'open' && <Zap className={cn("w-3.5 h-3.5 transition-all duration-300", currentStatus === 'open' ? "text-green-400 opacity-100" : "text-white/10 group-hover/item:text-green-400 group-hover/item:opacity-60")} />}
                {key === 'in_team' && <Users className={cn("w-3.5 h-3.5 transition-all duration-300", currentStatus === 'in_team' ? "text-blue-400 opacity-100" : "text-white/10 group-hover/item:text-blue-400 group-hover/item:opacity-60")} />}
                {key === 'busy' && <Rocket className={cn("w-3.5 h-3.5 transition-all duration-300", currentStatus === 'busy' ? "text-orange-400 opacity-100" : "text-white/10 group-hover/item:text-orange-400 group-hover/item:opacity-60")} />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function ProfileHeader({ 
  profile, 
  isOwner: initialIsOwner, 
  currentUserId, 
  currentUserRole,
  activeWorkspaceCount: initialWsCount, 
  totalWorkspaceCount: initialTotalWsCount = 0,
  projectCount: initialProjCount, 
  opinionCount: initialOpCount 
}: ProfileHeaderProps) {
  // Hardened ownership check
  const isOwner = initialIsOwner || (currentUserId === profile.id);
  
  const [isMessageModalOpen, setIsMessageModalOpen] = useState(false)
  const isDevViewingClient = currentUserRole === 'developer' && profile.user_role === 'client'
  const domain = getDomainBySlug(profile.primary_domain || '')
  const accentColor = domain?.accentColor || '#8B5CF6'
  const status = STATUS_CONFIG[profile.current_status] || STATUS_CONFIG.open
  const [isSaved, setIsSaved] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isReasonModalOpen, setIsReasonModalOpen] = useState(false)
  const [saveReason, setSaveReason] = useState('')
  const [mounted, setMounted] = useState(false)
  
  // Real-time states
  const [activeWorkspaceCount, setActiveWorkspaceCount] = useState(initialWsCount)
  const [totalWorkspaceCount, setTotalWorkspaceCount] = useState(initialTotalWsCount)
  const [projectCount, setProjectCount] = useState(initialProjCount)
  const [opinionCount, setOpinionCount] = useState(initialOpCount)
  const [overallRating, setOverallRating] = useState(profile.overall_rating || 0)
  const [reviewCount, setReviewCount] = useState(profile.review_count || 0)
  const [localStatus, setLocalStatus] = useState(profile.current_status)
  const [imgError, setImgError] = useState(false)
  const defaultAvatar = "https://api.dicebear.com/7.x/avataaars/svg?seed=" + (profile.id || "default")

  const { isFollowing, followerCount, isActionLoading, toggleFollow, isLoading } = useFollow(profile.id, currentUserId, profile.follower_count || 0)
  const supabase = createClient() as any

  // Sync with props if they change (e.g. on navigation)
  useEffect(() => {
    setActiveWorkspaceCount(initialWsCount)
    setTotalWorkspaceCount(initialTotalWsCount)
    setProjectCount(initialProjCount)
    setOpinionCount(initialOpCount)
    setOverallRating(profile.overall_rating || 0)
    setReviewCount(profile.review_count || 0)
    setLocalStatus(profile.current_status)
  }, [initialWsCount, initialTotalWsCount, initialProjCount, initialOpCount, profile.overall_rating, profile.review_count, profile.current_status])

  useEffect(() => {
    setMounted(true)

    // Subscribe directly to the users row for this profile.
    // The DB triggers (fn_sync_active_workspace_count, fn_update_follower_count)
    // already update active_workspace_count and follower_count atomically,
    // so we just read from the payload instead of running extra count queries.
    const usersChannel = supabase
      .channel(`profile-user-row-${profile.id}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'users',
        filter: `id=eq.${profile.id}`
      }, (payload: any) => {
        const newRow = payload.new
        if (newRow.active_workspace_count !== undefined) {
          setActiveWorkspaceCount(newRow.active_workspace_count)
        }
        if (newRow.overall_rating !== undefined) {
          setOverallRating(newRow.overall_rating)
        }
        if (newRow.review_count !== undefined) {
          setReviewCount(newRow.review_count)
        }
      })
      .subscribe()

    // Also watch projects and opinions for counts (no triggers on users table for these)
    const refreshProjectOpinionCounts = async () => {
      const [
        { count: projCount },
        { count: opCount }
      ] = await Promise.all([
        supabase
          .from('projects')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', profile.id),
        supabase
          .from('opinions')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', profile.id)
      ])

      if (projCount !== null) setProjectCount(projCount)
      if (opCount !== null) setOpinionCount(opCount)
    }

    const statsChannel = supabase
      .channel(`profile-stats-${profile.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'projects',
        filter: `user_id=eq.${profile.id}`
      }, () => refreshProjectOpinionCounts())
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'opinions',
        filter: `user_id=eq.${profile.id}`
      }, () => refreshProjectOpinionCounts())
      .subscribe()

    // Fetch initial saved status
    if (!isOwner && currentUserId) {
      const fetchSavedStatus = async () => {
        try {
          const res = await fetch(`/api/users/${profile.id}/save`)
          const data = await res.json()
          if (data.isSaved) setIsSaved(true)
        } catch (err) {
          console.error("Failed to fetch saved status", err)
        }
      }
      fetchSavedStatus()
    }

    return () => {
      supabase.removeChannel(usersChannel)
      supabase.removeChannel(statsChannel)
    }
  }, [profile.id, supabase])


  const handleShare = async () => {
    const shareData = {
      title: `${profile.full_name} on DEVOCEAN`,
      text: `Check out ${profile.full_name}'s professional profile on DEVOCEAN: ${profile.tagline || ''}`,
      url: typeof window !== 'undefined' ? window.location.href : '',
    }

    // Try Native Share first (Includes WhatsApp/Telegram natively on mobile)
    if (navigator.share) {
      try {
        await navigator.share(shareData)
        return
      } catch (err) {
        // If user cancelled, don't show the menu unless it was an absolute failure
      }
    }

    // Fallback: Open our custom premium menu
    setShowShareMenu(!showShareMenu)
  }

  const copyToClipboard = () => {
    navigator.clipboard.writeText(window.location.href)
    toast.success('Profile link copied to clipboard!')
    setShowShareMenu(false)
  }

  const shareToPlatform = (platform: 'whatsapp' | 'linkedin' | 'twitter') => {
    const url = encodeURIComponent(window.location.href)
    const text = encodeURIComponent(`Check out ${profile.full_name}'s professional profile on DEVOCEAN:`)
    const baseUrls = {
      whatsapp: `https://api.whatsapp.com/send?text=${text}%20${url}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      twitter: `https://twitter.com/intent/tweet?text=${text}&url=${url}`
    }
    
    window.open(baseUrls[platform], '_blank')
    setShowShareMenu(false)
  }

  const [showShareMenu, setShowShareMenu] = useState(false)
  const [isDMOpen, setIsDMOpen] = useState(false)
  const [isZoomed, setIsZoomed] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [showContactInfo, setShowContactInfo] = useState(false)
  const [showAllUrls, setShowAllUrls] = useState(false)
  const [showMobileDM, setShowMobileDM] = useState(false)
  const [mobileDMMessage, setMobileDMMessage] = useState('')
  const [isSendingDM, setIsSendingDM] = useState(false)

  const handleMobileSend = async () => {
    if (!mobileDMMessage.trim()) return
    setIsSendingDM(true)
    try {
      const res = await fetch('/api/messages/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiver_id: profile.id,
          message: mobileDMMessage.trim(),
        }),
      })

      if (!res.ok) {
        if (res.status === 403) {
          const data = await res.json()
          toast.warning(data.message || 'Your account is restricted from sending messages.', { duration: 5000 })
          return
        }
        const error = await res.json()
        throw new Error(error.message || 'Failed to send message')
      }

      toast.success('Message sent directly to ' + profile.full_name)
      setMobileDMMessage('')
      setShowMobileDM(false)
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || 'Something went wrong while sending message')
    } finally {
      setIsSendingDM(false)
    }
  }

  const receiverData = {
    id: profile.id,
    full_name: profile.full_name,
    avatar_url: profile.avatar_url,
    primary_profession: profile.primary_profession,
    domainColorHex: accentColor,
    isOnline: profile.is_active
  }

  const executeSave = async (reason?: string) => {
    setIsSaving(true)
    const originalState = isSaved
    setIsSaved(true) // Optimistic update

    try {
      const res = await fetch(`/api/users/${profile.id}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason || null })
      })
      
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 403 && data.code === 'UPGRADE_REQUIRED') {
          toast.error('This is a premium feature, need to upgrade to save this profile.')
          window.dispatchEvent(new CustomEvent('DEVOCEAN-upgrade-trigger', { detail: 'save_profile_attempt' }))
          setIsSaved(originalState)
          setIsSaving(false)
          return
        }
        throw new Error(data.error || 'Failed to update bookmark')
      }
      
      toast.success('Profile saved to bookmarks')
    } catch (err: any) {
      setIsSaved(originalState) // Revert on error
      if (err.message !== 'Pro Feature Required') {
        toast.error(err.message || 'Failed to update bookmark status')
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggleSave = async () => {
    if (!currentUserId || isSaving) {
      if (!currentUserId) toast.info('Please sign in to save profiles')
      return
    }

    if (isSaved) {
        setIsSaving(true)
        setIsSaved(false)
        try {
            const res = await fetch(`/api/users/${profile.id}/save`, { method: 'DELETE' })
            if (!res.ok) throw new Error('Failed to remove bookmark')
            toast.success('Profile removed from bookmarks')
        } catch (err: any) {
            setIsSaved(true)
            toast.error(err.message || 'Failed to remove bookmark')
        } finally {
            setIsSaving(false)
        }
        return
    }
    
    // Open modal to get reason before saving
    setSaveReason('')
    setIsReasonModalOpen(true)
  }

  return (
    <div className="rounded-md shadow-[0_20px_50px_rgba(0,0,0,0.5)] transform-gpu relative z-30">
      <div className="w-full h-[240px] sm:h-[320px] md:h-[400px] lg:h-[450px] relative bg-[#0a0a0a] overflow-hidden border-b border-white/5 rounded-t-md group/banner">
        <Image 
          src="/banner_collaboration.png" 
          alt="DEVOCEAN Collaboration Banner" 
          fill 
          className="object-cover opacity-90 transition-all duration-700 group-hover/banner:scale-105 group-hover/banner:opacity-100" 
          priority
          unoptimized={true}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060606] via-transparent to-transparent opacity-100"></div>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(0,229,255,0.1),transparent_70%)]"></div>
      </div>

      <div className="px-3 sm:px-6 md:px-10 pb-8 relative">
        {/* Mobile Edit & Menu Icons — smaller buttons, shifted down slightly */}
        <div className="absolute top-4 right-3 sm:hidden z-40 flex items-center gap-1.5">
          {isOwner && mounted && (
            <Link href="/settings" prefetch={true}>
               <button type="button" className="w-7 h-7 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white shadow-lg backdrop-blur-md active:scale-95 transition-all">
                  <Pencil className="w-3 h-3" />
               </button>
            </Link>
          )}
          <button type="button" onClick={() => setShowMobileMenu(true)} className="w-7 h-7 rounded-full bg-black/60 border border-white/20 flex items-center justify-center text-white shadow-lg backdrop-blur-md active:scale-95 transition-all">
             <MoreVertical className="w-3 h-3" />
          </button>
        </div>
        <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-start justify-between">
          
          <div className="flex flex-col items-start gap-2 sm:gap-3 w-full">
            {/* ── Avatar (Overlapping) ── */}
            <div className="relative mx-0 sm:mx-0 -mt-12 sm:-mt-20 z-20 shrink-0 w-fit">
              <div 
                onClick={() => setIsZoomed(true)}
                className="border-4 border-[#1b1b20] rounded-full w-20 h-20 sm:w-32 sm:h-32 bg-[#1b1b20] shadow-[0_4px_20px_rgba(0,0,0,0.6)] relative avatar-glow overflow-hidden cursor-pointer group"
              >
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors z-20 flex items-center justify-center">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                      <span className="text-[10px] font-black text-white uppercase tracking-tighter bg-black/40 px-2 py-1 rounded-full backdrop-blur-sm border border-white/10">VIEW</span>
                    </div>
                  </div>
                  <Image 
                    src={imgError ? defaultAvatar : (profile.avatar_url || defaultAvatar)} 
                    alt={profile.full_name} 
                    fill
                    sizes="(max-width: 640px) 80px, 128px"
                    className="object-cover border-none relative z-10 transition-transform duration-500 group-hover:scale-110"
                    onError={() => setImgError(true)}
                  />
              </div>
              <div 
                className="absolute bottom-4 sm:bottom-8 right-0 translate-x-[95%] text-black font-lexend font-extrabold text-[10px] uppercase px-3 py-1.5 rounded-lg whitespace-nowrap z-30 border-t border-white/50 backdrop-blur-sm" 
                style={{ 
                  backgroundColor: STATUS_CONFIG[localStatus]?.color || '#22C55E',
                  boxShadow: `0 0 20px ${STATUS_CONFIG[localStatus]?.color || '#22C55E'}, inset 0 2px 4px rgba(255,255,255,0.5)`
                }}
              >
                {STATUS_CONFIG[localStatus]?.label || 'Open to Collaborate'}
              </div>
            </div>

            {/* ── Main Info Column ── */}
            <div className="flex-1 min-w-0 pt-0 relative z-20 text-left">
              <div className="flex flex-wrap items-start justify-start gap-3 mb-1">
                <h1 className="text-[22px] sm:text-3xl font-medium text-foreground flex flex-wrap items-center justify-start gap-3">
                  {profile.full_name}
                  <VerifiedBadge 
                    isAdmin={profile.is_admin} 
                    tier={profile.subscription_tier} 
                    isVerified={profile.is_verified}
                    isGithubVerified={profile.github_verified}
                    githubStars={profile.github_stars}
                    size="md" 
                  />
                  {!!profile.is_banned ? (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 border-2 border-red-500/60 text-red-500 shadow-[0_0_20px_rgba(239,68,68,0.5)] animate-pulse" title="This account is permanently banned">
                      <Ban className="w-4 h-4" strokeWidth={2.5} />
                      <span className="text-[11px] font-mono font-black uppercase tracking-widest">Banned</span>
                    </div>
                  ) : !!profile.is_suspended ? (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/20 border-2 border-orange-500/60 text-orange-500 shadow-[0_0_20px_rgba(249,115,22,0.5)] animate-pulse" title="This account is temporarily suspended">
                      <ShieldAlert className="w-4 h-4" strokeWidth={2.5} />
                      <span className="text-[11px] font-mono font-black uppercase tracking-widest">Suspended</span>
                    </div>
                  ) : null}
                  
                  {reviewCount > 0 && (
                    <div className="hidden sm:flex items-center gap-1 ml-auto text-sm text-white/80">
                      <span className="font-medium text-white">{overallRating.toFixed(1)}</span>
                      <Star className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                    </div>
                  )}
                  {domain?.name && (
                    <span 
                      className="hidden sm:inline-flex items-center gap-2 text-[13px] sm:text-base font-medium tracking-wide px-4 py-1.5 rounded-xl bg-white/[0.03] border border-[#00e5ff]/20 text-[#00e5ff] shadow-[inner_0_1px_0_rgba(255,255,255,0.05),6px_6px_12px_rgba(0,0,0,0.4)] mx-auto sm:mx-0"
                      style={{ fontFamily: 'Manrope, sans-serif' }}
                    >
                      {domain.name}
                      {profile.github_verified && profile.github_stars !== undefined && profile.github_stars !== null && (
                        <span className="inline-flex items-center gap-1 bg-[#2ea44f]/10 border border-[#2ea44f]/30 rounded-md px-1.5 py-0.5 ml-1">
                          <Github className="w-2.5 h-2.5 text-[#2ea44f]" />
                          <span className="text-[9px] font-black text-[#2ea44f]">
                            {(profile.github_stars ?? 0) >= 1000 ? ((profile.github_stars ?? 0) / 1000).toFixed((profile.github_stars ?? 0) % 1000 === 0 ? 0 : 1) + 'K' : profile.github_stars}
                          </span>
                          <Star className="w-2 h-2 text-[#2ea44f] fill-[#2ea44f]" />
                        </span>
                      )}
                    </span>
                  )}
                </h1>
              </div>

              {domain?.name && (
                <div className="sm:hidden mt-2 mb-2 flex items-center justify-between w-full">
                  <span 
                    className="inline-flex items-center gap-2 text-[12px] font-medium tracking-wide px-3 py-1 rounded-lg bg-white/[0.03] border border-[#00e5ff]/20 text-[#00e5ff]"
                    style={{ fontFamily: 'Manrope, sans-serif' }}
                  >
                    {domain.name}
                    {profile.github_verified && profile.github_stars !== undefined && profile.github_stars !== null && (
                      <span className="inline-flex items-center gap-1 bg-[#2ea44f]/10 border border-[#2ea44f]/30 rounded-md px-1.5 py-0.5">
                        <Github className="w-2.5 h-2.5 text-[#2ea44f]" />
                        <span className="text-[9px] font-black text-[#2ea44f]">
                          {(profile.github_stars ?? 0) >= 1000 ? ((profile.github_stars ?? 0) / 1000).toFixed((profile.github_stars ?? 0) % 1000 === 0 ? 0 : 1) + 'K' : profile.github_stars}
                        </span>
                        <Star className="w-2 h-2 text-[#2ea44f] fill-[#2ea44f]" />
                      </span>
                    )}
                  </span>
                  {reviewCount > 0 && (
                    <div className="flex items-center gap-1 text-sm text-white/80">
                      <span className="font-medium text-white">{overallRating.toFixed(1)}</span>
                      <Star className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                    </div>
                  )}
                </div>
              )}

              {profile.primary_profession && (
                <div className="text-emerald-400 font-medium text-sm md:text-base mt-2 tracking-tight flex items-center justify-start gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.6)]"></div>
                  {profile.primary_profession}
                </div>
              )}

              {/* Tagline / About */}
              {profile.tagline && (
                <p 
                  className="text-white text-[12px] sm:text-[15px] font-medium leading-relaxed max-w-2xl opacity-80 mt-2 mx-0"
                  style={{ fontFamily: 'Manrope, sans-serif' }}
                >
                  {profile.tagline || profile.about || "Crafting the future of collaborative architectures on the DEVOCEAN network."}
                </p>
              )}

              {/* Mobile Location */}
              {profile.location && (
                <p 
                  className="sm:hidden text-gray-400 text-[11px] mt-1.5"
                  style={{ fontFamily: 'Manrope, sans-serif' }}
                >
                  📍 {profile.location}
                </p>
              )}
              {profile.location && (
                <p 
                  className="hidden sm:block text-gray-400 text-[12px] mt-1.5"
                  style={{ fontFamily: 'Manrope, sans-serif' }}
                >
                  📍 {profile.location}
                </p>
              )}

              {/* Email block removed per request */}

              <div className="mt-1 flex items-center justify-between w-full max-w-md mb-2 bg-black/40 rounded-md p-3 sm:bg-black/50 sm:p-4 sm:rounded-xl sm:mt-3 sm:mb-4 sm:border sm:border-white/10 sm:shadow-lg">
                <div className="flex flex-col items-center flex-1">
                  <span className="text-[14px] sm:text-[18px] font-medium font-lexend text-white leading-none">
                    {followerCount}
                  </span>
                  <span className="text-white/60 text-[8px] sm:text-[9px] font-lexend tracking-widest uppercase block whitespace-nowrap mt-1">Followers</span>
                </div>
                <div className="flex flex-col items-center flex-1 border-l border-white/10">
                  <span className="text-[14px] sm:text-[18px] font-medium font-lexend text-white leading-none">
                    {opinionCount}
                  </span>
                  <span className="text-white/60 text-[8px] sm:text-[9px] font-lexend tracking-widest uppercase block whitespace-nowrap mt-1">Opinions</span>
                </div>
                <div className="flex flex-col items-center flex-1 border-l border-white/10">
                  <span className="text-[14px] sm:text-[18px] font-medium font-lexend text-white leading-none">
                    {projectCount}
                  </span>
                  <span className="text-white/60 text-[8px] sm:text-[9px] font-lexend tracking-widest uppercase block whitespace-nowrap mt-1">Projects</span>
                </div>
                <div className="flex flex-col items-center flex-1 border-l border-white/10">
                  <span className="text-[14px] sm:text-[18px] font-medium font-lexend text-white leading-none">
                    {totalWorkspaceCount}
                  </span>
                  <span className="text-white/60 text-[8px] sm:text-[9px] font-lexend tracking-widest uppercase block whitespace-nowrap mt-1">Workspaces</span>
                </div>
              </div>
              
              {/* Social Links — GitHub | LeetCode | Portfolio | Share */}
              <div className="hidden sm:flex items-center justify-center sm:justify-start gap-3 flex-wrap relative z-30 sm:mt-6">
                {profile.github_url && (
                  <div className="group/tip relative">
                    <a
                      href={formatUrl(profile.github_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] shadow-[4px_4px_8px_rgba(0,0,0,0.1),-4px_-4px_8px_rgba(255,255,255,0.8)] dark:shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] flex items-center justify-center text-muted-foreground transition-all duration-200"
                    >
                      <Github className="w-5 h-5" />
                    </a>
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-black/90 border border-white/10 text-white text-[10px] font-bold rounded-md opacity-0 group-hover/tip:opacity-100 transition-all duration-200 whitespace-nowrap pointer-events-none z-50 shadow-xl translate-y-1 group-hover/tip:translate-y-0">
                      GitHub
                    </div>
                  </div>
                )}
                {/* LinkedIn */}
                {profile.linkedin_url && (
                  <div className="group/tip relative">
                    <a
                      href={formatUrl(profile.linkedin_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 transition-all duration-200 hover:text-blue-400 hover:border-blue-400/30"
                    >
                      <Linkedin className="w-[18px] h-[18px]" />
                    </a>
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-black/90 border border-white/10 text-white text-[10px] font-bold rounded-md opacity-0 group-hover/tip:opacity-100 transition-all duration-200 whitespace-nowrap pointer-events-none z-50 shadow-xl translate-y-1 group-hover/tip:translate-y-0">
                      LinkedIn
                    </div>
                  </div>
                )}
                {/* LeetCode */}
                {profile.leetcode_url && (
                  <div className="group/tip relative">
                    <a
                      href={formatUrl(profile.leetcode_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 transition-all duration-200 hover:text-[#FFA116] hover:border-[#FFA116]/30"
                    >
                      <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" className="w-[18px] h-[18px]">
                        <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.956-.207a1.384 1.384 0 0 0-.207-1.953l-3.5-2.831c-2.293-1.854-5.76-1.554-7.66.721l-1.026 1.099-2.093-2.24a1.373 1.373 0 0 0-1.951.018 1.383 1.383 0 0 0-.018 1.955l2.093 2.24L22.44 2.11C23.085 1.5 23.13 0.5 22.5.092c-.63-.408-1.55-.308-2.062.224l-3.235 3.364-1.28-1.109-2.09-1.814a1.365 1.365 0 0 0-.961-.438z"/>
                      </svg>
                    </a>
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-black/90 border border-white/10 text-white text-[10px] font-bold rounded-md opacity-0 group-hover/tip:opacity-100 transition-all duration-200 whitespace-nowrap pointer-events-none z-50 shadow-xl translate-y-1 group-hover/tip:translate-y-0">
                      LeetCode
                    </div>
                  </div>
                )}
                {profile.twitter_url && (
                  <div className="group/tip relative">
                    <a
                      href={formatUrl(profile.twitter_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-md bg-[#1b1b20] border border-white/5 shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] flex items-center justify-center text-gray-400 transition-all duration-200"
                    >
                      <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" className="w-[18px] h-[18px]">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                      </svg>
                    </a>
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-black/90 border border-white/10 text-white text-[10px] font-bold rounded-md opacity-0 group-hover/tip:opacity-100 transition-all duration-200 whitespace-nowrap pointer-events-none z-50 shadow-xl translate-y-1 group-hover/tip:translate-y-0">
                      X URL
                    </div>
                  </div>
                )}
                {profile.portfolio_url && (
                  <div className="group/tip relative">
                    <a
                      href={formatUrl(profile.portfolio_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-md bg-[#1b1b20] border border-white/5 shadow-[4px_4px_8_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] flex items-center justify-center text-gray-400 transition-all duration-200"
                    >
                      <Globe className="w-5 h-5" />
                    </a>
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-black/90 border border-white/10 text-white text-[10px] font-bold rounded-md opacity-0 group-hover/tip:opacity-100 transition-all duration-200 whitespace-nowrap pointer-events-none z-50 shadow-xl translate-y-1 group-hover/tip:translate-y-0">
                      Portfolio
                    </div>
                  </div>
                )}
                <div className="relative">
                  <div className="group/tip relative">
                    <button
                      type="button"
                      onClick={handleShare}
                      className={cn(
                        "w-10 h-10 rounded-md bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 transition-all duration-300 relative z-30",
                        showShareMenu ? "bg-white/10 text-white ring-2 ring-brand-purple/50" : "hover:bg-white/10 hover:text-white"
                      )}
                      suppressHydrationWarning
                    >
                      <Share2 className="w-5 h-5" />
                    </button>
                    {!showShareMenu && (
                      <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 px-2 py-1 bg-black/90 border border-white/10 text-white text-[10px] font-bold rounded-md opacity-0 group-hover/tip:opacity-100 transition-all duration-200 whitespace-nowrap pointer-events-none z-50 shadow-xl translate-y-1 group-hover/tip:translate-y-0">
                        Share
                      </div>
                    )}
                  </div>

                  {/* ── Premium Share Menu ── */}
                  <AnimatePresence>
                    {showShareMenu && (
                      <>
                        <motion.div 
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          onClick={() => setShowShareMenu(false)}
                          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]"
                        />
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: 10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: 10 }}
                          className="absolute bottom-full mb-4 left-0 z-50 min-w-[200px] bg-[#0d0d0d]/90 backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden"
                        >
                          <div className="p-2 space-y-1">
                            <button
                              onClick={() => shareToPlatform('whatsapp')}
                              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-green-500/10 text-gray-300 hover:text-green-400 transition-colors group/item"
                            >
                              <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                                <MessageCircle className="w-4.5 h-4.5 text-green-500" />
                              </div>
                              <span className="text-[13px] font-medium">WhatsApp</span>
                            </button>
                            
                            <button
                              onClick={() => shareToPlatform('linkedin')}
                              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-blue-500/10 text-gray-300 hover:text-blue-400 transition-colors group/item"
                            >
                              <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                                <Linkedin className="w-4.5 h-4.5 text-blue-500" />
                              </div>
                              <span className="text-[13px] font-medium">LinkedIn</span>
                            </button>

                            <button
                              onClick={() => shareToPlatform('twitter')}
                              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 text-gray-300 hover:text-white transition-colors group/item"
                            >
                              <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center">
                                <Twitter className="w-4.5 h-4.5" />
                              </div>
                              <span className="text-[13px] font-medium">Twitter (X)</span>
                            </button>

                            <div className="h-[1px] bg-white/5 my-1" />

                            <button
                              onClick={copyToClipboard}
                              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 text-gray-300 hover:text-white transition-colors group/item"
                            >
                              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                                <Copy className="w-4.5 h-4.5" />
                              </div>
                              <span className="text-[13px] font-medium">Copy Link</span>
                            </button>
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>

                {/* ── Follow Button Area ── */}
                {!isOwner && (
                  <div className="flex items-center gap-2">
                    {isLoading ? (
                      <div className="h-10 w-[110px] rounded-xl bg-white/5 animate-pulse border border-white/5 shadow-[4px_4px_10px_rgba(0,0,0,0.5)]" />
                    ) : isFollowing ? (
                      <DropdownMenu.Root>
                        <DropdownMenu.Trigger asChild>
                          <button
                            type="button"
                            disabled={isActionLoading}
                            className={cn(
                              "h-10 px-4 rounded-xl flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase transition-all duration-200 select-none border bg-black/60 border-[#00e5ff]/30 text-[#00e5ff] shadow-[4px_4px_10px_rgba(0,0,0,0.85),-2px_-2px_6px_rgba(255,255,255,0.04),inset_0_1px_1px_rgba(0,229,255,0.08)] hover:border-[#00e5ff]/50",
                              isActionLoading && "opacity-50 cursor-not-allowed"
                            )}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Following</span>
                            <ChevronDown className="w-3.5 h-3.5 opacity-50" />
                          </button>
                        </DropdownMenu.Trigger>

                        <DropdownMenu.Portal>
                          <DropdownMenu.Content
                            align="end"
                            sideOffset={8}
                            className="z-[1000] w-[180px] rounded-[16px] p-2 bg-[#0a0a0a]/95 backdrop-blur-xl border border-white/10 shadow-2xl font-mona animate-in fade-in zoom-in-95 duration-200"
                          >
                            <DropdownMenu.Item
                              onSelect={() => toggleFollow()}
                              className="flex items-center gap-3 w-full p-2.5 rounded-[8px] outline-none select-none transition-colors focus:bg-white/[0.08] hover:bg-white/[0.08] cursor-pointer group"
                            >
                              <UserMinus className="w-[15px] h-[15px] text-red-400 group-hover:scale-110 transition-transform" />
                              <span className="text-[13px] font-medium text-red-400">Unfollow</span>
                            </DropdownMenu.Item>
                          </DropdownMenu.Content>
                        </DropdownMenu.Portal>
                      </DropdownMenu.Root>
                    ) : (
                      <button
                        type="button"
                        onClick={toggleFollow}
                        disabled={isActionLoading}
                        style={{
                          background: 'linear-gradient(160deg, #1e1e1e 0%, #0a0a0a 100%)',
                          boxShadow: '4px 4px 10px rgba(0,0,0,0.85), -2px -2px 6px rgba(255,255,255,0.06), inset 0 1px 1px rgba(255,255,255,0.12), inset 0 -1px 2px rgba(0,0,0,0.7)'
                        }}
                        className={cn(
                          "h-10 px-4 rounded-xl flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase transition-all duration-200 select-none border border-white/[0.08] text-white hover:shadow-[6px_6px_14px_rgba(0,0,0,0.9),-3px_-3px_8px_rgba(255,255,255,0.07)]",
                          isActionLoading && "opacity-50 cursor-not-allowed"
                        )}
                      >
                        {isActionLoading ? (
                          <div className="w-3 h-3 border border-white/30 border-t-white/80 rounded-full animate-spin" />
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Follow</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}



              </div>
            </div>
          </div>

          {/* ── Action Buttons & Ratings ── */}
          <div className="w-full md:w-auto md:pt-[105px] flex flex-col gap-2 justify-start min-w-[300px] relative z-40">
            {/* Active Workspaces Badge */}
            <div className="w-full flex items-center justify-center px-4 py-2.5 rounded-full border border-[#00e5ff]/20 bg-[var(--card-bg)] shadow-[inset_2px_2px_5px_rgba(0,0,0,0.1),0_0_20px_rgba(0,229,255,0.05)] dark:shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4),0_0_20px_rgba(0,229,255,0.1)]">
               <div className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-[#00e5ff]" />
                  <span className="text-[#00e5ff] text-[10px] font-bold tracking-widest uppercase text-center">CURRENTLY ACTIVE IN {activeWorkspaceCount} TEAM WORKSPACES</span>
               </div>
            </div>

            {/* Main Action Button */}
            {!isOwner && !isDevViewingClient && (
              <div className="w-full relative overflow-hidden group rounded-lg mt-1">
                <CollaborationButton
                  receiver={receiverData}
                  currentUserId={currentUserId}
                  className="w-full justify-center !py-4 !text-[11px] uppercase tracking-widest relative overflow-hidden hover:!translate-y-0 hover:!scale-100 hover:!shadow-[8px_8px_16px_rgba(0,0,0,0.6),-4px_-4px_12px_rgba(255,255,255,0.02),inset_0_1px_2px_rgba(255,255,255,0.1),inset_0_-2px_4px_rgba(0,0,0,0.8)]"
                >
                  <div className="absolute inset-0 opacity-5 transition-colors"></div>
                  REQUEST COLLABORATION
                </CollaborationButton>
              </div>
            )}

            {isDevViewingClient && (
              <div className="w-full mt-1 p-4 rounded-xl bg-white/[0.03] border border-white/10 text-center">
                <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">
                  Direct contact restricted. Clients will reach out to you if interested.
                </span>
              </div>
            )}

            {/* Secondary Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mt-2 pt-2 border-t border-white/5 relative z-40">
              {mounted && (
                isOwner ? (
                  <div className="w-full hidden sm:block">
                    <Link href="/settings" className="w-full block">
                      <button
                        type="button"
                        className="w-full h-[48px] inline-flex items-center justify-center gap-2.5 text-[9px] uppercase tracking-[0.2em] font-medium px-10 py-2 rounded-xl bg-slate-950 border-t border-white/10 hover:border-white/20 transition-all shadow-[0_8px_20px_rgba(0,0,0,0.6),inset_0_1px_1px_rgba(255,255,255,0.15)] group relative overflow-hidden text-white hover:scale-[1.02] active:scale-95 whitespace-nowrap"
                      >
                        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.08] to-transparent -translate-x-full group-hover:animate-shimmer" />
                        <div className="w-1.5 h-1.5 rounded-full bg-brand-purple relative z-10 shadow-[0_0_10px_rgba(163,82,255,0.8)]" />
                        <Settings2 className="w-3.5 h-3.5 text-white/50 group-hover:rotate-90 transition-transform duration-500 relative z-10" />
                        <span className="relative z-10">EDIT PROFILE</span>
                        <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
                      </button>
                    </Link>
                  </div>
                ) : (
                    <div className="flex-1 flex gap-2">


                      {!isDevViewingClient && (
                        <button
                          type="button"
                          onClick={() => { if (window.innerWidth < 640) { setShowMobileDM(true) } else { setIsDMOpen(true) } }}
                          className="flex-1 h-[40px] bg-[#0070f3] hover:bg-[#0060df] text-white rounded-full flex items-center justify-center gap-2 group transition-all font-semibold px-6 shadow-md"
                        >
                          <Send className="w-4 h-4 fill-white -rotate-45 -mt-1 group-hover:scale-110 transition-transform" />
                          Message
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleToggleSave}
                        disabled={isSaving}
                        className={cn("bookmarkBtn", isSaved && "!bg-brand-amber/10 !border-brand-amber/30")}
                      >
                        <span className="IconContainer">
                          <Bookmark className={cn("icon w-4 h-4 text-white", isSaved && "fill-white scale-110")} />
                        </span>
                        <p className="text font-lexend">
                          {isSaving ? "..." : (isSaved ? "Saved" : "Save")}
                        </p>
                      </button>
                    </div>
                )
              )}
            </div>
            
            <DirectMessageModal 
              isOpen={isDMOpen} 
              onClose={() => setIsDMOpen(false)} 
              receiver={{
                id: profile.id,
                full_name: profile.full_name,
                avatar_url: profile.avatar_url ?? undefined
              }}
            />
          </div>
        </div>
      </div>

      {/* Mobile Menus */}
      {mounted && createPortal(
        <AnimatePresence>
          {showMobileMenu && (
            <>
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowMobileMenu(false)}
                className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm sm:hidden"
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                className="fixed bottom-0 left-0 right-0 z-[9999] sm:hidden flex flex-col gap-1 rounded-t-[24px] overflow-hidden"
                style={{
                  fontFamily: 'Lexend, sans-serif',
                  background: 'linear-gradient(180deg, #141518 0%, #0d0e10 100%)',
                  boxShadow: '0 -4px 40px rgba(0,0,0,0.8), 0 -1px 0 rgba(255,255,255,0.06)'
                }}
              >
              <div className="px-6 pt-5 pb-8">
              <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-5" />
              
              <button onClick={() => { setShowMobileMenu(false); handleShare(); }} className="w-full flex items-center gap-4 py-2.5 text-white transition-all text-left">
                <Share2 className="w-4 h-4 text-gray-300 shrink-0" />
                <span className="font-medium text-sm">Share via</span>
              </button>
              
              <button onClick={() => { setShowMobileMenu(false); setShowContactInfo(true); }} className="w-full flex items-center gap-4 py-2.5 text-white transition-all text-left">
                <MessageCircle className="w-4 h-4 text-gray-300 shrink-0" />
                <span className="font-medium text-sm">Contact Info</span>
              </button>
              
              <button onClick={() => { setShowMobileMenu(false); setShowAllUrls(true); }} className="w-full flex items-center gap-4 py-2.5 text-white transition-all text-left">
                <Globe className="w-4 h-4 text-gray-300 shrink-0" />
                <span className="font-medium text-sm">Digital Footprint</span>
              </button>
              
              {!isOwner && (
                <button onClick={() => { toggleFollow(); }} disabled={isActionLoading} className="w-full flex items-center gap-4 py-2.5 text-white transition-all text-left">
                  {isFollowing ? <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" /> : <UserPlus className="w-4 h-4 text-gray-300 shrink-0" />}
                  <span className="font-medium text-sm">{isFollowing ? 'Following' : 'Follow'}</span>
                  <span className="ml-auto text-xs text-gray-500">{followerCount}</span>
                </button>
              )}
              </div>
            </motion.div>
          </>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Contact Info Modal — full screen, fixed, top z */}
      {mounted && createPortal(
        <AnimatePresence>
          {showContactInfo && (
            <motion.div 
              initial={{ opacity: 0, y: '100%' }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
              className="fixed inset-0 z-[9999] sm:hidden flex flex-col p-4"
              style={{
                fontFamily: 'Lexend, sans-serif',
                background: 'linear-gradient(180deg, #141518 0%, #0d0e10 100%)'
              }}
            >
            <div className="flex items-center gap-4 mb-6">
              <button onClick={() => setShowContactInfo(false)} className="text-white hover:bg-white/10 p-2 rounded-full transition-colors">
                <X className="w-6 h-6" />
              </button>
              <h3 className="text-base font-semibold text-white">Contact info</h3>
            </div>
            
            <div className="flex flex-col gap-4 px-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-3">
                  <Globe className="w-4 h-4 text-gray-400" />
                  <span className="text-sm font-semibold text-white">Your profile</span>
                </div>
                <a href={typeof window !== 'undefined' ? window.location.href : '#'} className="text-[#0070f3] text-xs break-all ml-7 font-normal">{typeof window !== 'undefined' ? window.location.href : ''}</a>
              </div>
              
              {(profile.show_email_publicly || isOwner) && profile.email && (
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-3">
                    <MessageCircle className="w-4 h-4 text-gray-400" />
                    <span className="text-sm font-semibold text-white">Email</span>
                  </div>
                  <a href={`mailto:${profile.email}`} className="text-[#0070f3] text-xs break-all ml-7 font-normal">{profile.email}</a>
                </div>
              )}
              
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-3">
                  <Globe className="w-4 h-4 text-gray-400" />
                  <span className="text-sm font-semibold text-white">Joined Date</span>
                </div>
                <div className="text-[#0070f3] text-xs ml-7 font-normal">
                  {new Date((profile as any).created_at || new Date()).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                </div>
              </div>
            </div>
          </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Digital Footprint Modal — full screen, fixed, top z, slide from bottom */}
      {mounted && createPortal(
        <AnimatePresence>
          {showAllUrls && (
            <motion.div 
              initial={{ opacity: 0, y: '100%' }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
              className="fixed inset-0 z-[9999] sm:hidden flex flex-col p-4 overflow-y-auto"
              style={{
                fontFamily: 'Lexend, sans-serif',
                background: 'linear-gradient(180deg, #141518 0%, #0d0e10 100%)'
              }}
            >
            <div className="flex items-center gap-4 mb-6 shrink-0">
              <button onClick={() => setShowAllUrls(false)} className="text-white hover:bg-white/10 p-2 rounded-full transition-colors">
                <X className="w-6 h-6" />
              </button>
              <h3 className="text-base font-semibold text-white">Digital Footprint</h3>
            </div>
            
            <div className="flex flex-col gap-4 px-2">
              {profile.github_url && (
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-3">
                    <Github className="w-4 h-4 text-gray-300 shrink-0" />
                    <span className="text-sm font-semibold text-white">Github profile</span>
                  </div>
                  <a href={formatUrl(profile.github_url)} target="_blank" rel="noopener noreferrer" className="text-[#0070f3] text-xs break-all ml-7 font-normal">
                    {formatUrl(profile.github_url)}
                  </a>
                </div>
              )}
              {profile.linkedin_url && (
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-3">
                    <Linkedin className="w-4 h-4 text-gray-300 shrink-0" />
                    <span className="text-sm font-semibold text-white">LinkedIn profile</span>
                  </div>
                  <a href={formatUrl(profile.linkedin_url)} target="_blank" rel="noopener noreferrer" className="text-[#0070f3] text-xs break-all ml-7 font-normal">
                    {formatUrl(profile.linkedin_url)}
                  </a>
                </div>
              )}
              {profile.leetcode_url && (
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-3">
                    <svg role="img" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor" className="w-4 h-4 text-gray-300 shrink-0">
                      <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.956-.207a1.384 1.384 0 0 0-.207-1.953l-3.5-2.831c-2.293-1.854-5.76-1.554-7.66.721l-1.026 1.099-2.093-2.24a1.373 1.373 0 0 0-1.951.018 1.383 1.383 0 0 0-.018 1.955l2.093 2.24L22.44 2.11C23.085 1.5 23.13 0.5 22.5.092c-.63-.408-1.55-.308-2.062.224l-3.235 3.364-1.28-1.109-2.09-1.814a1.365 1.365 0 0 0-.961-.438z"/>
                    </svg>
                    <span className="text-sm font-semibold text-white">LeetCode profile</span>
                  </div>
                  <a href={formatUrl(profile.leetcode_url)} target="_blank" rel="noopener noreferrer" className="text-[#0070f3] text-xs break-all ml-7 font-normal">
                    {formatUrl(profile.leetcode_url)}
                  </a>
                </div>
              )}
              {profile.twitter_url && (
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-3">
                    <Twitter className="w-4 h-4 text-gray-300 shrink-0" />
                    <span className="text-sm font-semibold text-white">X profile</span>
                  </div>
                  <a href={formatUrl(profile.twitter_url)} target="_blank" rel="noopener noreferrer" className="text-[#0070f3] text-xs break-all ml-7 font-normal">
                    {formatUrl(profile.twitter_url)}
                  </a>
                </div>
              )}
              {profile.portfolio_url && (
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-gray-300 shrink-0" />
                    <span className="text-sm font-semibold text-white">Portfolio profile</span>
                  </div>
                  <a href={formatUrl(profile.portfolio_url)} target="_blank" rel="noopener noreferrer" className="text-[#0070f3] text-xs break-all ml-7 font-normal">
                    {formatUrl(profile.portfolio_url)}
                  </a>
                </div>
              )}
              {!profile.github_url && !profile.linkedin_url && !profile.leetcode_url && !profile.twitter_url && !profile.portfolio_url && (
                 <div className="text-gray-400 text-sm py-4">No Digital Footprint added yet.</div>
              )}
            </div>
          </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Mobile Direct Message Bottom Sheet */}
      {mounted && createPortal(
        <AnimatePresence>
          {showMobileDM && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => { setShowMobileDM(false); setMobileDMMessage(''); }}
                className="fixed inset-0 z-[9998] bg-black/70 backdrop-blur-sm sm:hidden"
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
                className="fixed bottom-0 left-0 right-0 z-[9999] sm:hidden flex flex-col rounded-t-[24px] overflow-hidden"
                style={{
                  fontFamily: 'Lexend, sans-serif',
                  background: 'linear-gradient(180deg, #141518 0%, #0d0e10 100%)',
                  boxShadow: '0 -4px 40px rgba(0,0,0,0.9), 0 -1px 0 rgba(255,255,255,0.06)'
                }}
              >
              {/* Header */}
              <div className="flex items-center gap-3 px-4 pt-5 pb-3 border-b border-white/[0.06]">
                <div className="relative shrink-0">
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-white/10 relative">
                    <Image src={profile.avatar_url || '/default-avatar.png'} alt={profile.full_name} fill className="object-cover rounded-full" />
                  </div>
                  <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#0d0e10]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-sm truncate">{profile.full_name}</p>
                  {profile.primary_profession && <p className="text-gray-400 text-xs truncate">{profile.primary_profession}</p>}
                </div>
                <button onClick={() => { setShowMobileDM(false); setMobileDMMessage(''); }} className="text-gray-400 hover:text-white p-1.5 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Message Input Area — taller */}
              <div className="px-4 py-3">
                <div className="flex items-end gap-2 bg-white/[0.05] border border-white/10 rounded-2xl px-4 py-3">
                  <textarea
                    value={mobileDMMessage}
                    onChange={(e) => setMobileDMMessage(e.target.value)}
                    placeholder="Write a message..."
                    rows={8}
                    className="flex-1 bg-transparent text-sm text-white placeholder-gray-500 resize-none outline-none leading-relaxed"
                    style={{ fontFamily: 'Lexend, sans-serif', minHeight: '150px' }}
                  />
                  <button
                    onClick={handleMobileSend}
                    disabled={!mobileDMMessage.trim() || isSendingDM}
                    className="w-9 h-9 rounded-full bg-[#0070f3] disabled:bg-white/10 disabled:text-gray-600 text-white flex items-center justify-center transition-all shrink-0 mb-0.5"
                  >
                    {isSendingDM ? (
                      <div className="w-3 h-3 border border-white/30 border-t-white/80 rounded-full animate-spin" />
                    ) : (
                      <Send className="w-4 h-4 fill-white -rotate-45" />
                    )}
                  </button>
                </div>
                {/* Emoji bar */}
                <div className="flex items-center gap-4 mt-2 px-1 text-xl">
                  {['😊','👍','🙏','🔥','💡','🚀','✅','❤️'].map(emoji => (
                    <button
                      key={emoji}
                      onClick={() => setMobileDMMessage(prev => prev + emoji)}
                      className="transition-transform active:scale-75"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="h-4" />
              </div>
            </motion.div>
          </>
          )}
        </AnimatePresence>,
        document.body
      )}

      <ProfileImageOverlay 
        isOpen={isZoomed}
        onClose={() => setIsZoomed(false)}
        imageUrl={imgError ? defaultAvatar : (profile.avatar_url || defaultAvatar)}
        userName={profile.full_name}
      />

      <AnimatePresence>
        {isReasonModalOpen && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsReasonModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md bg-[#0a0a0a] border border-white/10 rounded-2xl p-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)] z-10"
            >
              <h3 className="text-lg font-black text-white font-lexend mb-2">Save Profile</h3>
              <p className="text-sm text-gray-400 mb-4">Add a short note to remember why you saved this profile (optional).</p>
              
              <textarea
                value={saveReason}
                onChange={(e) => setSaveReason(e.target.value)}
                placeholder="e.g., Good frontend developer for my next project..."
                className="w-full h-24 bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-brand-purple resize-none mb-4"
              />
              
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setIsReasonModalOpen(false)}
                  className="px-4 py-2 text-sm font-bold text-gray-400 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <ShinyButton
                  onClick={() => {
                    setIsReasonModalOpen(false)
                    executeSave(saveReason)
                  }}
                  className="!px-6 !py-2 !text-sm bg-brand-purple/20 border-brand-purple/50 text-brand-purple"
                >
                  Save Profile
                </ShinyButton>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

