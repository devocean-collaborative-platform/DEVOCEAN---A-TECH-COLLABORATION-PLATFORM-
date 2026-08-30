'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { Manrope } from 'next/font/google'
const manrope = Manrope({ subsets: ['latin'] })
import Image from 'next/image'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { Heart, MessageSquare, Share2, Bookmark, Send, Smile, X, MoreHorizontal, ThumbsUp, Edit2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useUser } from '@clerk/nextjs'
import { useQueryClient, useQuery, useMutation, useInfiniteQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import EmojiPicker, { Theme } from 'emoji-picker-react'
import * as Popover from '@radix-ui/react-popover'
import { OpinionFeedItem, UIComment } from '@/types/opinion.types'
import { useOptimisticOpinionLike } from '@/hooks/useOptimisticOpinionLike'
import { Pill } from '@/components/ui/Pill'
import { cn } from '@/lib/utils/cn'
import { ShieldAlert } from 'lucide-react'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'
import { EditOpinionModal } from '@/components/opinions/EditOpinionModal'

// Custom hook to fetch helpers
function useHelpers(opinionId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['opinion-helpers', opinionId],
    queryFn: async () => {
      const res = await fetch(`/api/opinions/${opinionId}/helpers`)
      if (!res.ok) throw new Error('Failed to fetch helpers')
      return res.json() as Promise<any[]>
    },
    enabled
  })
}

interface OpinionCardProps {
  opinion: OpinionFeedItem
  isDayMode?: boolean
  isAdmin?: boolean
}

// ── Text Parsing Utility ──────────────────────────────────────────────────
function parseBodyText(text: string, isDayMode?: boolean) {
  // Convert #hashtags to purple clickable spans
  const parts = text.split(/(#[a-zA-Z0-9_]+)/g)
  return parts.map((part, i) => {
    if (part.startsWith('#')) {
      return (
        <span 
          key={i} 
          onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('set-opinion-search', { detail: part })); }}
          className={cn(
            "hover:underline cursor-pointer transition-colors font-bold tracking-tight",
            isDayMode ? "text-[#0A66C2] hover:text-[#004182]" : "text-[#0A66C2] hover:text-[#004182]"
          )}>
          {part}
        </span>
      )
    }
    return <React.Fragment key={i}>{part}</React.Fragment>
  })
}

// ── Image Grid Component ──────────────────────────────────────────────────
function ImageGrid({ urls, onImageClick }: { urls: string[], onImageClick: (url: string) => void }) {
  if (urls.length === 0) return null
  
  const baseClasses = "rounded-none object-cover cursor-pointer transition-opacity"

  if (urls.length === 1) {
    return (
      <div className="relative w-full rounded-none">
        <Image src={urls[0]} alt="" width={1200} height={1200} className="w-full h-auto object-contain rounded-none cursor-pointer" onClick={() => onImageClick(urls[0])} />
      </div>
    )
  }

  if (urls.length === 2) {
    return (
      <div className="grid grid-cols-2 gap-0.5 h-32 sm:h-48 md:h-64">
        <div className="relative w-full h-full">
          <Image src={urls[0]} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={baseClasses} onClick={() => onImageClick(urls[0])} />
        </div>
        <div className="relative w-full h-full">
          <Image src={urls[1]} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={baseClasses} onClick={() => onImageClick(urls[1])} />
        </div>
      </div>
    )
  }
  
  if (urls.length === 3) {
    return (
      <div className="grid grid-cols-2 gap-0.5 h-32 sm:h-48 md:h-64">
        <div className="relative w-full h-full col-span-1 row-span-2">
          <Image src={urls[0]} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={cn(baseClasses)} onClick={() => onImageClick(urls[0])} />
        </div>
        <div className="flex flex-col gap-0.5">
          <div className="relative w-full h-[calc(50%-1px)]">
            <Image src={urls[1]} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={cn(baseClasses)} onClick={() => onImageClick(urls[1])} />
          </div>
          <div className="relative w-full h-[calc(50%-1px)]">
            <Image src={urls[2]} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={cn(baseClasses)} onClick={() => onImageClick(urls[2])} />
          </div>
        </div>
      </div>
    )
  }

  // 4 or more
  return (
    <div className="grid grid-cols-2 gap-0.5 h-32 sm:h-48 md:h-64">
      {urls.slice(0, 4).map((url, i) => (
        <div key={i} className="relative h-full w-full">
          <Image src={url} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={baseClasses} onClick={() => onImageClick(url)} />
          {i === 3 && urls.length > 4 && (
            <div 
              className="absolute inset-0 bg-black/60 rounded-none flex items-center justify-center cursor-pointer pointer-events-none"
            >
              <span className="text-white font-mona font-bold text-xl">+{urls.length - 4}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export function OpinionCard({ opinion, isDayMode, isAdmin }: OpinionCardProps) {
  const [isReadMore, setIsReadMore] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const [lightboxImage, setLightboxImage] = useState<string | null>(null)
  const [commentInput, setCommentInput] = useState('')
  const [replyingTo, setReplyingTo] = useState<{ id: string, name: string } | null>(null)
  const [showOptions, setShowOptions] = useState(false)
  const [showLikers, setShowLikers] = useState(false)
  const [showHelpersModal, setShowHelpersModal] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)

  // Keep the underlying feed fixed while the liker sheet owns scrolling.
  useEffect(() => {
    if (!showLikers) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [showLikers])
  
  const [isDeleting, setIsDeleting] = useState(false)
  const [isSaved, setIsSaved] = useState(!!opinion.user_saved)
  const [visibleCommentsCount, setVisibleCommentsCount] = useState(3)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])
  const commonEmojis = ['😂', '👍', '❤️', '🔥', '🙌', '💯', '👏', '🤔', '👀', '✨']

  const onEmojiClick = (emoji: string) => {
    setCommentInput(prev => prev + emoji)
    setShowEmojiPicker(false)
  }

  // Sync state with props when feed refetches or filters
  useEffect(() => {
    setIsSaved(!!opinion.user_saved)
  }, [opinion.user_saved])
  
  const queryClient = useQueryClient()
  const { user } = useUser()

  const { isLiked, likeCount, toggleLike, isPending } = useOptimisticOpinionLike({
    opinionId: opinion.id,
    initialIsLiked: !!opinion.user_liked,
    initialLikeCount: opinion.like_count
  })

  const {
    data: likersData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage
  } = useInfiniteQuery({
    queryKey: ['opinions', opinion.id, 'likers'],
    queryFn: async ({ pageParam = 0 }) => {
      const res = await fetch(`/api/opinions/${opinion.id}/likes?cursor=${pageParam}&limit=10`)
      if (!res.ok) throw new Error('Unable to load likes')
      const data = await res.json()
      return data as { likers: Array<{ id: string; full_name: string; username?: string; avatar_url?: string | null; tagline?: string | null }>; nextCursor?: number }
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    initialPageParam: 0,
    enabled: showLikers,
  })

  const likers = useMemo(() => likersData?.pages.flatMap(page => page.likers) || [], [likersData])

  const { data: helpers, isLoading: isLoadingHelpers } = useHelpers(opinion.id, showHelpersModal)

  // Determine if body exceeds ~5 lines roughly by character count (approx 280 chars)
  const isLongText = opinion.body.length > 280

  const { data: fetchedComments = [], isLoading: isLoadingComments } = useQuery({
    queryKey: ['opinions', opinion.id, 'comments'],
    queryFn: async () => {
      const res = await fetch(`/api/opinions/${opinion.id}/comments`)
      if (!res.ok) throw new Error('Failed to fetch comments')
      return res.json() as Promise<UIComment[]>
    },
    enabled: showComments
  })

  const commentsTree = useMemo(() => {
    const map = new Map<string, UIComment>()
    const roots: UIComment[] = []
    fetchedComments.forEach(c => map.set(c.id, { ...c, replies: [] }))
    fetchedComments.forEach(c => {
      if (c.parent_id) {
        const parent = map.get(c.parent_id)
        if (parent) parent.replies!.push(map.get(c.id)!)
      } else {
        roots.push(map.get(c.id)!)
      }
    })
    return roots
  }, [fetchedComments])

  const postComment = useMutation({
    mutationFn: async ({ text, parentId }: { text: string, parentId?: string | null }) => {
      const res = await fetch(`/api/opinions/${opinion.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text, parent_id: parentId })
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => null)
        if (res.status === 403 && errData?.error === 'GO TO PROFILE AND FILL INFO FIRST') {
           throw new Error(errData.error)
        }
        throw new Error('Failed to post comment')
      }
      return res.json() as Promise<UIComment>
    },
    onSuccess: (newComment) => {
      queryClient.setQueryData(['opinions', opinion.id, 'comments'], (old: UIComment[] = []) => {
        return [...old, newComment]
      })
      queryClient.invalidateQueries({ queryKey: ['opinions'] })
      setCommentInput('')
      setReplyingTo(null)
    },
    onError: (err: any) => {
      if (err.message === 'GO TO PROFILE AND FILL INFO FIRST') {
        toast.error('Please go to your profile and set up your role first!')
      } else {
        toast.error(err.message || 'Failed to post comment')
      }
    }
  })

  const toggleCommentLike = useMutation({
    mutationFn: async ({ commentId, isLiked }: { commentId: string, isLiked: boolean }) => {
      const res = await fetch(`/api/opinions/${opinion.id}/comments/like`, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ comment_id: commentId })
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => null)
        if (res.status === 403 && errData?.error === 'GO TO PROFILE AND FILL INFO FIRST') {
           throw new Error(errData.error)
        }
        throw new Error('Failed to like comment')
      }
      return { id: commentId, ...(await res.json()) }
    },
    onMutate: async ({ commentId, isLiked }) => {
      await queryClient.cancelQueries({ queryKey: ['opinions', opinion.id, 'comments'] })
      const previousComments = queryClient.getQueryData<UIComment[]>(['opinions', opinion.id, 'comments'])
      queryClient.setQueryData<UIComment[]>(['opinions', opinion.id, 'comments'], old => {
        if (!old) return old
        return old.map(c => {
          if (c.id === commentId) {
            return {
              ...c,
              user_liked: !isLiked,
              like_count: c.like_count + (!isLiked ? 1 : -1)
            }
          }
          return c
        })
      })
      return { previousComments }
    },
    onError: (err: any, variables, context) => {
      if (context?.previousComments) {
        queryClient.setQueryData(['opinions', opinion.id, 'comments'], context.previousComments)
      }
      if (err.message === 'GO TO PROFILE AND FILL INFO FIRST') {
        toast.error('Please go to your profile and set up your role first!')
      } else {
        toast.error(err.message || 'Failed to update like')
      }
    }
  })

  const deleteComment = useMutation({
    mutationFn: async (commentId: string) => {
      const res = await fetch(`/api/opinions/comments/${commentId}`, {
        method: 'DELETE'
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to delete comment')
      }
      return commentId
    },
    onSuccess: (deletedId) => {
      queryClient.setQueryData(['opinions', opinion.id, 'comments'], (old: UIComment[] = []) => {
        // Also remove any replies associated with the deleted comment
        return old.filter(c => c.id !== deletedId && c.parent_id !== deletedId)
      })
      toast.success('Comment deleted')
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to delete comment')
    }
  })

  const handleSendComment = () => {
    if (!commentInput.trim() || postComment.isPending) return
    postComment.mutate({ text: commentInput, parentId: replyingTo?.id })
  }

  const toggleComments = () => {
    setShowComments(!showComments)
  }

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this opinion?")) return
    setIsDeleting(true)
    try {
      const res = await fetch(`/api/opinions?id=${opinion.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to delete opinion")
      }
      queryClient.invalidateQueries({ queryKey: ['opinions'] })
    } catch (e: any) {
      console.error(e)
      alert(e.message || "Failed to delete opinion.")
    } finally {
      setIsDeleting(false)
      setShowOptions(false)
    }
  }

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/profile/${opinion.user.username}#opinion-${opinion.id}`
    const shareData = {
      title: opinion.title || `Opinion by ${opinion.user.full_name}`,
      text: opinion.body.substring(0, 100) + "...",
      url: shareUrl,
    }

    try {
      if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData)
        toast.success('Shared successfully!')
      } else {
        await navigator.clipboard.writeText(shareUrl)
        toast.success('Link copied to clipboard!')
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Error sharing:', err)
        // Fallback to clipboard if share fails
        try {
          await navigator.clipboard.writeText(shareUrl)
          toast.success('Link copied to clipboard!')
        } catch (clipErr) {
          toast.error('Failed to copy link')
        }
      }
    }
  }

  const toggleSave = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/opinions/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ opinionId: opinion.id })
      })
      if (!res.ok) throw new Error('Failed to toggle save')
      return res.json()
    },
    onMutate: async () => {
      const prevSaved = isSaved
      setIsSaved(!prevSaved)
      return { prevSaved }
    },
    onError: (err: any, variables: any, context: any) => {
      if (context) setIsSaved(context.prevSaved)
      toast.error('Failed to save post')
    },
    onSuccess: (data) => {
      setIsSaved(data.saved)
      if (data.saved) {
        toast.success('Post saved to your bookmarks')
      } else {
        toast.success('Post removed from bookmarks')
      }
      queryClient.invalidateQueries({ queryKey: ['opinions'] })
    }
  })

  const toggleHelp = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/opinions/${opinion.id}/help`, {
        method: 'POST'
      })
      if (!res.ok) throw new Error('Failed to toggle help')
      return res.json()
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['opinions'] })
      toast.success(data.user_offered_help ? 'Help offered! The poster will see your signal.' : 'Help offer removed.')
    }
  })

  return (
    <>
      <article 
        id={`opinion-${opinion.id}`}
        className={cn(
          "relative group scroll-mt-24 transition-all duration-500 rounded-none",
          isDayMode 
            ? "bg-white border-b border-x-0 border-t-0 border-gray-200/80 py-4 px-1 sm:px-5 shadow-sm"
            : "neumorphic-container border-b border-x-0 border-t-0 border-white/[0.07] py-4 px-1 sm:px-6"
        )}
      >
        {/* Subtle top-left light source reflection (Dark Mode Only) */}
        {!isDayMode && (
          <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
        )}
        
        {/* Subtitle Card Glow (Dark Mode Only) */}
        {!isDayMode && (
          <div className="absolute -top-20 -left-20 w-40 h-40 bg-purple-500/5 rounded-full blur-[100px] pointer-events-none group-hover:bg-purple-500/10 transition-all duration-700" />
        )}
        
        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4 px-2 sm:px-0">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <Link href={`/profile/${opinion.user.id}`} className={cn(
              "shrink-0 w-10 h-10 sm:w-12 sm:h-12 shadow-lg relative overflow-hidden rounded-full",
              !isDayMode && "avatar-glow"
            )}>
                <Image 
                  src={opinion.user.avatar_url || "https://api.dicebear.com/7.x/avataaars/svg?seed=" + (opinion.user.id || "default")} 
                  alt={opinion.user.full_name} 
                  fill
                  sizes="40px"
                  className="object-cover border-none relative z-10"
                />
            </Link>
            <div className="flex-1 min-w-0">
              <Link href={`/profile/${opinion.user.id}`} className="block w-full">
                <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
                  <h4 className={cn(
                    "font-semibold text-[11px] sm:text-sm leading-tight flex items-center gap-1 sm:gap-1.5",
                    isDayMode ? "text-black" : "text-foreground"
                  )}>
                    {opinion.user.full_name}
                    <VerifiedBadge 
                      tier={opinion.user.subscription_tier} 
                      isAdmin={opinion.user.is_admin} 
                      isVerified={opinion.user.is_verified}
                      size="sm" 
                    />
                  </h4>
                  <span className={cn("text-[9px] sm:text-xs shrink-0", isDayMode ? "text-black/10" : "text-white/20")}>•</span>
                  <span className={cn(
                    "text-[9px] sm:text-xs whitespace-nowrap shrink-0",
                    isDayMode ? "text-black/40" : "text-muted-foreground"
                  )}>
                    {formatDistanceToNow(new Date(opinion.created_at), { addSuffix: true })}
                  </span>
                </div>
              </Link>
              {(opinion.user as any).tagline && (
                <p className={cn(
                  "text-[10px] sm:text-[12px] mt-0.5 sm:mt-1 line-clamp-1 w-full truncate",
                  isDayMode ? "text-black/30" : "text-white/40"
                )}>
                  {opinion.user.tagline}
                </p>
              )}
            </div>
          </div>
          
          <div className="relative">
            {(opinion.is_owner || isAdmin) && (
            <button 
              onClick={() => setShowOptions(!showOptions)}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0",
                showOptions 
                  ? (isDayMode ? "text-black bg-black/10" : "text-foreground bg-foreground/10") 
                  : (isDayMode ? "text-black/40 hover:text-black hover:bg-black/5" : "text-muted-foreground hover:text-foreground hover:bg-foreground/5")
              )}
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
            )}
            
            <AnimatePresence>
              {showOptions && opinion.is_owner && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  transition={{ duration: 0.15 }}
                  className={cn(
                    "absolute right-0 mt-2 w-48 rounded-2xl shadow-xl overflow-hidden z-50 flex flex-col py-1.5 border backdrop-blur-xl",
                    isDayMode ? "bg-white/90 border-black/5" : "bg-[var(--card-bg)] border-[var(--card-border)]"
                  )}
                >
                  <button 
                    onClick={() => { setShowOptions(false); setIsEditModalOpen(true) }}
                    className={cn(
                      "w-full text-left px-4 py-2.5 text-sm transition-colors font-medium flex items-center gap-2",
                      isDayMode ? "text-black/60 hover:bg-black/5 hover:text-black" : "text-foreground/70 hover:text-foreground hover:bg-foreground/5"
                    )}
                  >
                    <Edit2 className="w-4 h-4" />
                    Edit post
                  </button>
                  <button 
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="w-full text-left px-4 py-2.5 text-sm text-red-500 hover:bg-red-500/10 transition-colors font-medium flex items-center gap-2 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    {isDeleting ? "Deleting..." : "Delete post"}
                  </button>
                </motion.div>
              )}

              {showOptions && !opinion.is_owner && isAdmin && (
                <motion.div 
                   initial={{ opacity: 0, scale: 0.95, y: -10 }}
                   animate={{ opacity: 1, scale: 1, y: 0 }}
                   exit={{ opacity: 0, scale: 0.95, y: -10 }}
                   transition={{ duration: 0.15 }}
                   className={cn(
                     "absolute right-0 mt-2 w-48 rounded-2xl shadow-xl overflow-hidden z-50 flex flex-col py-1.5 border backdrop-blur-xl bg-black/80 border-brand-cyan/20",
                     isDayMode ? "bg-white/90 border-black/5" : "bg-[var(--card-bg)] border-[var(--card-border)]"
                   )}
                >
                  <div className="px-4 py-2 text-[10px] font-black text-brand-cyan uppercase tracking-widest border-b border-white/5 mb-1">
                    Superadmin Actions
                  </div>
                  <button 
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className="w-full text-left px-4 py-2.5 text-sm text-red-500 hover:bg-red-500/10 transition-colors font-bold flex items-center gap-2 disabled:opacity-50"
                  >
                    <ShieldAlert className="w-4 h-4" />
                    {isDeleting ? "Force Deleting..." : "Force Delete"}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Click outside overlay to close dropdown */}
            {showOptions && (
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setShowOptions(false)} 
              />
            )}
          </div>
        </div>

        {/* ── Body ──────────────────────────────────────────────────────── */}
        <div className="mt-6 px-2 sm:px-0">
          {opinion.signal_type && opinion.signal_type !== 'general' && (
             <div className="mb-3 flex items-center gap-2">
                <span className={cn(
                  manrope.className,
                  "px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-md border",
                  opinion.signal_type === 'blocker' ? "bg-red-500/10 text-red-500 border-red-500/20" :
                  opinion.signal_type === 'experiment' ? "bg-amber-500/10 text-amber-500 border-amber-500/20" :
                  opinion.signal_type === 'co-builder' ? "bg-blue-500/10 text-blue-500 border-blue-500/20" :
                  opinion.signal_type === 'progress' ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" :
                  "bg-purple-500/10 text-purple-500 border-purple-500/20"
                )}>
                  {opinion.signal_type}
                </span>
                {opinion.tech_requirements && opinion.tech_requirements.length > 0 && (
                   <div className="flex gap-1.5 flex-wrap">
                      {opinion.tech_requirements.map(tech => (
                         <span key={tech} className={cn("px-1.5 py-0.5 text-[9px] font-bold border rounded", isDayMode ? "bg-black/5 border-black/10 text-black/50" : "bg-white/5 border-white/10 text-white/50")}>
                           {tech}
                         </span>
                      ))}
                   </div>
                )}
             </div>
          )}
          {opinion.title && (
            <h3 className={cn(
              "font-bold font-lexend text-[13px] sm:text-[15px] md:text-base mb-2 sm:mb-3 leading-snug",
              isDayMode ? "text-black" : "text-foreground"
            )}>
              {opinion.title}
            </h3>
          )}
          
          <div className="relative">
            <motion.div 
              initial={false}
              animate={{ height: !isLongText || isReadMore ? 'auto' : '130px' }}
              className="overflow-hidden"
              style={{
                WebkitMaskImage: !isReadMore && isLongText ? 'linear-gradient(to bottom, black 50%, transparent 100%)' : 'none',
                maskImage: !isReadMore && isLongText ? 'linear-gradient(to bottom, black 50%, transparent 100%)' : 'none',
              }}
            >
              <p className={cn(
                "text-[11px] min-[400px]:text-[13px] sm:text-[14px] leading-[1.7] tracking-[0.01em] whitespace-pre-wrap break-words font-medium min-[400px]:font-medium sm:font-normal",
                manrope.className,
                "[word-spacing:0.04em]",
                isDayMode ? "text-black sm:font-normal" : "text-white sm:font-light"
              )}>
                {parseBodyText(opinion.body, isDayMode)}
              </p>
            </motion.div>
            
            {isLongText && (
              <button 
                onClick={() => setIsReadMore(!isReadMore)}
                className={cn(
                  "text-[13px] font-medium mt-2 transition-colors",
                  isDayMode ? "text-gray-500 hover:text-gray-700" : "text-gray-400 hover:text-gray-300"
                )}
              >
                {isReadMore ? 'Show less' : '...see more'}
              </button>
            )}
          </div>

          {/* ── Images Grid ──────────────────────────────────────────────── */}
          {opinion.image_urls && (
            <div className="mt-4 mb-2 -mx-2 sm:mx-0 rounded-none overflow-hidden">
              <ImageGrid urls={opinion.image_urls} onImageClick={setLightboxImage} />
            </div>
          )}

          {/* ── Link "OG" Cards ────────────────────────────────────────────── */}
          {opinion.link_urls && opinion.link_urls.length > 0 && (
            <div className="mt-3 flex flex-col gap-2">
              {opinion.link_urls.map((url, idx) => {
                const title = opinion.link_titles?.[idx] || url.replace(/^https?:\/\//, '')
                const domainMatch = url.match(/^https?:\/\/([^/?#]+)(?:[/?#]|$)/i)
                const domainName = domainMatch ? domainMatch[1] : 'External Link'
                
                return (
                  <a 
                    key={idx} 
                    href={url} 
                    target="_blank" 
                    rel="noreferrer"
                    className={cn(
                      "flex flex-col p-2 sm:p-3 rounded-xl transition-all group",
                      isDayMode 
                        ? "bg-black/[0.03] border border-black/5 hover:bg-black/[0.05]" 
                        : "bg-white/[0.02] border border-white/5 hover:bg-white/[0.05]"
                    )}
                  >
                    <div className="flex items-center gap-1.5 mb-1 text-[9px] sm:text-[10px]">
                      <div className={cn(
                        "w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-sm overflow-hidden flex items-center justify-center relative",
                        isDayMode ? "bg-black/10" : "bg-foreground/10"
                      )}>
                        <Image src={`https://www.google.com/s2/favicons?domain=${domainName}&sz=32`} alt="" fill sizes="14px" className="object-cover" />
                      </div>
                      <span className={cn("truncate uppercase tracking-wider font-bold", isDayMode ? "text-black/40" : "text-muted-foreground/50")}>{domainName}</span>
                    </div>
                    <span className={cn(
                      "text-[11px] sm:text-[13px] font-medium transition-colors line-clamp-1",
                      isDayMode ? "text-black" : "text-foreground/90"
                    )}>
                      {title}
                    </span>
                  </a>
                )
              })}
            </div>
          )}

          {/* ── Hashtags Pills ───────────────────────────────────────────── */}
          {opinion.hashtags && opinion.hashtags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
               {opinion.hashtags.map((tag) => (
                 <span 
                   key={tag} 
                   onClick={(e) => { e.stopPropagation(); window.dispatchEvent(new CustomEvent('set-opinion-search', { detail: `#${tag}` })); }}
                   className="text-[#0A66C2] hover:text-[#004182] text-[12px] hover:underline cursor-pointer font-bold tracking-tight"
                 >
                   #{tag}
                 </span>
               ))}
            </div>
          )}

          {/* Author Tech Stack indicators (Small) */}
          {(opinion.user as any).user_tech_stack && ((opinion.user as any).user_tech_stack as any).length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5 opacity-60 hover:opacity-100 transition-opacity">
               {((opinion.user as any).user_tech_stack as any).slice(0, 3).map((tech: any, idx: number) => (
                 <span key={idx} className="text-[9px] font-black uppercase tracking-tighter text-white/40 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                   {tech.tech}
                 </span>
               ))}
               {(opinion.user.user_tech_stack as any).length > 3 && (
                 <span className="text-[9px] font-black text-white/20">+{(opinion.user.user_tech_stack as any).length - 3}</span>
               )}
            </div>
          )}
        </div>

        {/* ── Engagement Bar ────────────────────────────────────────────── */}
        {likeCount > 0 && <button onClick={() => setShowLikers(true)} className="mt-4 flex items-center gap-1.5 text-xs text-white/45 hover:text-blue-300 transition-colors"><ThumbsUp className="h-3.5 w-3.5 text-blue-400" /> {likeCount} {likeCount === 1 ? 'like' : 'likes'}</button>}
        
        {/* Helper Action */}
        {opinion.signal_type && ['blocker', 'experiment', 'co-builder'].includes(opinion.signal_type) && (
           <div className={cn("mt-4 px-2 sm:px-4 py-3 rounded-lg flex items-center justify-between border", isDayMode ? "bg-black/5 border-black/10" : "bg-white/5 border-white/10")}>
              <span className={cn("text-[11px] font-medium", isDayMode ? "text-black/60" : "text-white/60")}>
                {opinion.help_count || 0} {opinion.help_count === 1 ? 'developer has' : 'developers have'} offered help
              </span>
              <button 
                onClick={(e) => { e.stopPropagation(); opinion.is_owner ? setShowHelpersModal(true) : toggleHelp.mutate(); }}
                disabled={!opinion.is_owner && toggleHelp.isPending}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-bold transition-all disabled:opacity-50",
                  opinion.is_owner 
                    ? "bg-white/10 text-white hover:bg-white/20"
                    : (opinion.user_offered_help 
                        ? "bg-emerald-500/20 text-emerald-500 border border-emerald-500/30 hover:bg-emerald-500/30"
                        : "bg-blue-600 text-white hover:bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.3)] hover:shadow-[0_0_20px_rgba(59,130,246,0.5)]")
                )}
              >
                {opinion.is_owner ? 'View Helpers' : (opinion.user_offered_help ? "✓ Help Offered" : "I Can Help")}
              </button>
           </div>
        )}

        <div className={cn(
          "mt-6 pt-4 flex items-center justify-between border-t px-2 sm:px-0",
          isDayMode ? "border-black/5" : "border-white/5"
        )}>
          <div className="flex items-center gap-8">
            <button 
              onClick={(e) => { e.stopPropagation(); toggleLike(); }}
              className={cn(
                "flex items-center gap-2 text-xs font-black transition-all group/btn",
                isLiked 
                  ? "text-blue-500" 
                  : (isDayMode ? "text-black/30 hover:text-blue-500" : "text-muted-foreground hover:text-blue-500")
              )}
            >
              <ThumbsUp className={cn("w-5 h-5 transition-transform group-hover/btn:scale-110", isLiked && "fill-current")} />
              {likeCount}
            </button>

            <button 
              onClick={toggleComments}
              className={cn(
                "flex items-center gap-2 text-xs font-black transition-all group/btn",
                showComments 
                  ? "text-purple-500" 
                  : (isDayMode ? "text-black/30 hover:text-purple-500" : "text-muted-foreground hover:text-purple-500")
              )}
            >
              <MessageSquare className="w-5 h-5 transition-transform group-hover/btn:scale-110" />
              {opinion.comment_count}
            </button>

            <button 
              onClick={(e) => { e.stopPropagation(); handleShare(); }}
              className={cn(
                "flex items-center gap-2 text-xs font-black transition-all group/btn",
                isDayMode ? "text-black/30 hover:text-emerald-500" : "text-muted-foreground hover:text-emerald-400"
              )}
            >
              <Share2 className="w-5 h-5 transition-transform group-hover/btn:scale-110" />
              SHARE
            </button>
          </div>

          <button 
            onClick={(e) => { e.stopPropagation(); toggleSave.mutate(undefined as any); }}
            className={cn(
              "transition-all",
              isSaved 
                ? (isDayMode ? "text-black" : "text-purple-400") 
                : (isDayMode ? "text-black/20 hover:text-black" : "text-muted-foreground hover:text-purple-400")
            )}
          >
            <Bookmark className={cn("w-5 h-5", isSaved && "fill-current")} />
          </button>
        </div>

        {/* ── Comment Section ───────────────────────────────────────────── */}
        <AnimatePresence>
          {showComments && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-3 pt-4 overflow-visible px-2 sm:px-0"
            >
              {/* Comment Input */}
              <div className="flex gap-4 mb-8">
                <div className={cn(
                  "w-8 h-8 shrink-0 shadow-md relative overflow-hidden rounded-full",
                  !isDayMode && "avatar-glow"
                )}>
                  <Image src={user?.imageUrl || "https://www.gravatar.com/avatar/?d=mp"} fill sizes="32px" className="object-cover" alt="" />
                </div>
                <div className="flex-1 flex flex-col gap-3">
                  {replyingTo && (
                    <div className={cn(
                      "flex items-center gap-2 px-4 py-1.5 rounded-full w-fit",
                      isDayMode ? "bg-black/5" : "bg-white/5"
                    )}>
                      <span className={cn("text-xs font-medium", isDayMode ? "text-black/60" : "text-white/60")}>
                        Replying to <span className="text-purple-500 font-bold">{replyingTo.name}</span>
                      </span>
                      <button onClick={() => setReplyingTo(null)} className={cn("ml-2 transition-colors", isDayMode ? "text-black/20 hover:text-black" : "text-white/20 hover:text-white")}>
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  <div className="relative group/input flex-1">
                    <input 
                      type="text" 
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendComment()}
                      placeholder={replyingTo ? "Write a reply..." : "Add a comment..."}
                      className={cn(
                        "w-full rounded-full py-2 pl-4 pr-24 text-[13px] transition-all focus:outline-none focus:ring-2",
                        isDayMode 
                          ? "bg-black/[0.04] text-black placeholder-black/30 focus:ring-purple-500/10 focus:bg-white border border-transparent focus:border-purple-500/20 shadow-inner" 
                          : "bg-white/5 text-foreground placeholder-white/30 focus:ring-purple-500/20 focus:bg-white/10 border border-white/5 shadow-inner"
                      )}
                      disabled={postComment.isPending}
                    />
                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      <div className="relative">
                        <Popover.Root open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
                          <Popover.Trigger asChild>
                            <button
                              className={cn(
                                "p-1.5 rounded-full transition-colors flex items-center justify-center",
                                isDayMode ? "text-black/60 hover:bg-black/5 hover:text-black/80" : "text-white/60 hover:bg-white/10 hover:text-white/80"
                              )}
                            >
                              <Smile className="w-5 h-5" />
                            </button>
                          </Popover.Trigger>
                          <Popover.Portal>
                            <Popover.Content 
                              className="z-[9999]" 
                              sideOffset={5} 
                              collisionPadding={10}
                            >
                              <div
                                data-lenis-prevent
                                style={{ touchAction: 'pan-y', overscrollBehavior: 'contain' }}
                                onWheel={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                                onTouchMove={(e) => e.stopPropagation()}
                              >
                                <EmojiPicker 
                                  onEmojiClick={(emojiData) => {
                                    onEmojiClick(emojiData.emoji)
                                    setShowEmojiPicker(false)
                                  }} 
                                  theme={isDayMode ? Theme.LIGHT : Theme.DARK}
                                  height={450}
                                />
                              </div>
                            </Popover.Content>
                          </Popover.Portal>
                        </Popover.Root>
                      </div>
                      <button 
                        onClick={handleSendComment}
                        disabled={postComment.isPending || !commentInput.trim()}
                        className={cn(
                          "p-1.5 rounded-full transition-all shadow-sm active:scale-95 flex items-center justify-center",
                          commentInput.trim() 
                            ? "bg-purple-600 text-white shadow-purple-500/20 hover:bg-purple-700" 
                            : "bg-purple-500/10 text-purple-500/40 dark:bg-purple-500/10 dark:text-purple-500/50"
                        )}
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Comment List */}
              <div className="flex flex-col gap-6">
                {isLoadingComments ? (
                  <div className="flex justify-center py-6"><span className="w-6 h-6 rounded-full border-2 border-purple-500 border-t-transparent animate-spin" /></div>
                ) : commentsTree.length === 0 ? (
                  <div className={cn("text-center py-8 text-xs font-bold uppercase tracking-widest opacity-20", isDayMode ? "text-black" : "text-white")}>
                    No comments yet. Start the conversation!
                  </div>
                ) : (
                  <>
                  {commentsTree.slice(0, visibleCommentsCount).map(comment => (
                    <div key={comment.id} className="flex gap-2 sm:gap-3 relative">
                      <Link href={`/profile/${comment.user?.id || '#'}`} className={cn(
                        "w-7 h-7 sm:w-10 sm:h-10 shrink-0 shadow-sm block relative overflow-hidden rounded-full mt-1",
                        !isDayMode && "avatar-glow"
                      )}>
                        <Image 
                          src={comment.user?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.user?.id || comment.id}`} 
                          alt="" 
                          fill 
                          sizes="40px" 
                          className="object-cover" 
                        />
                      </Link>
                      <div className="flex-1 min-w-0 min-w-0">
                        <div className="px-0 py-1 transition-colors relative group/comment bg-transparent">
                          <div className="flex items-start justify-between">
                            <div className="flex flex-col">
                              <Link href={`/profile/${comment.user?.id || '#'}`} className={cn(
                                "font-semibold text-[13px] hover:underline decoration-current/30 truncate flex items-center gap-1.5",
                                isDayMode ? "text-black" : "text-foreground"
                              )}>
                                {comment.user?.full_name || 'Member'}
                                <VerifiedBadge 
                                  tier={(comment.user as any)?.subscription_tier} 
                                  isAdmin={(comment.user as any)?.user_role === 'admin'} 
                                  isVerified={(comment.user as any)?.is_verified}
                                  size="sm" 
                                />
                                {(comment.user as any)?.primary_domain && (
                                  <span className="text-[10px] font-normal px-1.5 py-0.5 rounded-sm bg-black/5 dark:bg-white/10 opacity-70">
                                    {(comment.user as any).primary_domain}
                                  </span>
                                )}
                              </Link>
                              {comment.user && (comment.user as any).tagline && (
                                <span className={cn("text-[9px] sm:text-[10px] mt-0.5 line-clamp-1", isDayMode ? "text-[#00000070]" : "text-white/60")}>
                                  {(comment.user as any).tagline}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={cn("text-[11px] font-medium opacity-50", isDayMode ? "text-black" : "text-white")}>
                                {formatDistanceToNow(new Date(comment.created_at), { addSuffix: false })}
                              </span>
                              <Popover.Root open={openDropdownId === comment.id} onOpenChange={(open) => setOpenDropdownId(open ? comment.id : null)}>
                                <Popover.Trigger asChild>
                                  <button
                                    className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-black/50 dark:text-white/70 transition-colors"
                                  >
                                    <MoreHorizontal className="w-4 h-4" />
                                  </button>
                                </Popover.Trigger>
                                <Popover.Portal>
                                  <Popover.Content 
                                    className={cn(
                                      "w-36 rounded-lg shadow-xl border overflow-hidden z-[60]",
                                      isDayMode ? "bg-white border-black/5" : "bg-zinc-900 border-white/10"
                                    )}
                                    align="end"
                                    sideOffset={5}
                                  >
                                    <Link 
                                      href={`/profile/${comment.user?.id || '#'}`}
                                      className={cn(
                                        "block px-3 py-2 text-xs font-medium transition-colors text-left w-full",
                                        isDayMode ? "hover:bg-black/5 text-black" : "hover:bg-white/5 text-white"
                                      )}
                                    >
                                      See profile
                                    </Link>
                                    {(comment.user?.clerk_id === user?.id || opinion.user?.clerk_id === user?.id || isAdmin) && (
                                      <button
                                        onClick={() => {
                                          if (window.confirm('Delete this comment permanently?')) {
                                            deleteComment.mutate(comment.id)
                                          }
                                          setOpenDropdownId(null)
                                        }}
                                        className="block px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 transition-colors text-left w-full"
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </Popover.Content>
                                </Popover.Portal>
                              </Popover.Root>
                            </div>
                          </div>
                          <p 
                            className={cn(
                              "text-[11px] sm:text-[13px] mt-1 sm:mt-2 leading-relaxed break-words whitespace-pre-wrap font-normal",
                              isDayMode ? "text-[#000000e6]" : "text-foreground/90"
                            )}
                            style={{ fontFamily: "-apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', 'Fira Sans', Ubuntu, Oxygen, 'Oxygen Sans', Cantarell, 'Droid Sans', 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Lucida Grande', Helvetica, Arial, sans-serif" }}
                          >
                            {comment.body}
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-4 mt-1.5 ml-2 text-[12px] font-semibold tracking-tight">
                          <button 
                            onClick={() => toggleCommentLike.mutate({ commentId: comment.id, isLiked: !!comment.user_liked })}
                            className={cn(
                              "transition-all flex items-center gap-1",
                              comment.user_liked 
                                ? "text-blue-500" 
                                : (isDayMode ? "text-black/40 hover:text-blue-500" : "text-white/40 hover:text-blue-400")
                            )}
                          >
                            <Heart className={cn("w-3.5 h-3.5", comment.user_liked && "fill-current")} />
                            Like {comment.like_count > 0 && <span className="ml-1 opacity-70 font-normal">({comment.like_count})</span>}
                          </button>
                          <div className="w-px h-3 bg-black/10 dark:bg-white/10" />
                          <button 
                            onClick={() => setReplyingTo({ id: comment.id, name: comment.user?.full_name || 'User' })} 
                            className={cn(
                              "transition-colors flex items-center gap-1",
                              isDayMode ? "text-black/40 hover:text-black/70" : "text-white/40 hover:text-white/70"
                            )}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Reply
                          </button>
                        </div>

                        {/* Nested Replies */}
                        {comment.replies && comment.replies.length > 0 && (
                          <div className="mt-4 flex flex-col gap-4">
                            {comment.replies.map(reply => (
                              <div key={reply.id} className="flex gap-3">
                                <Link href={`/profile/${reply.user?.id || '#'}`} className={cn(
                                  "w-8 h-8 shrink-0 shadow-sm block relative overflow-hidden rounded-full mt-1",
                                  !isDayMode && "avatar-glow"
                                )}>
                                  <Image 
                                    src={reply.user?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${reply.user?.id || reply.id}`} 
                                    alt="" 
                                    fill 
                                    sizes="32px" 
                                    className="object-cover" 
                                  />
                                </Link>
                                <div className="flex-1 min-w-0">
                                    <div className="px-0 py-1 transition-colors relative group/reply bg-transparent">
                                      <div className="flex items-start justify-between">
                                        <div className="flex flex-col">
                                          <Link href={`/profile/${reply.user?.id || '#'}`} className={cn(
                                            "font-semibold text-[12px] hover:underline decoration-current/30 truncate flex items-center gap-1.5",
                                            isDayMode ? "text-black" : "text-white"
                                          )}>
                                            {reply.user?.full_name || 'Member'}
                                            <VerifiedBadge 
                                              tier={(reply.user as any)?.subscription_tier} 
                                              isAdmin={(reply.user as any)?.user_role === 'admin'} 
                                              isVerified={(reply.user as any)?.is_verified}
                                              size="sm" 
                                            />
                                          </Link>
                                          {reply.user && (reply.user as any).tagline && (
                                            <span className={cn("text-[9px] sm:text-[10px] mt-0.5 line-clamp-1", isDayMode ? "text-[#00000070]" : "text-white/60")}>
                                              {(reply.user as any).tagline}
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <span className={cn("text-[10px] font-medium opacity-50", isDayMode ? "text-black" : "text-white")}>
                                            {formatDistanceToNow(new Date(reply.created_at), { addSuffix: false })}
                                          </span>
                                            <Popover.Root open={openDropdownId === reply.id} onOpenChange={(open) => setOpenDropdownId(open ? reply.id : null)}>
                                              <Popover.Trigger asChild>
                                                <button
                                                  className="p-1 rounded-full hover:bg-black/10 dark:hover:bg-white/10 text-black/50 dark:text-white/70 transition-colors"
                                                >
                                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                                </button>
                                              </Popover.Trigger>
                                              <Popover.Portal>
                                                <Popover.Content 
                                                  className={cn(
                                                    "w-36 rounded-lg shadow-xl border overflow-hidden z-[60]",
                                                    isDayMode ? "bg-white border-black/5" : "bg-zinc-900 border-white/10"
                                                  )}
                                                  align="end"
                                                  sideOffset={5}
                                                >
                                                  <Link 
                                                    href={`/profile/${reply.user?.id || '#'}`}
                                                    className={cn(
                                                      "block px-3 py-2 text-xs font-medium transition-colors text-left w-full",
                                                      isDayMode ? "hover:bg-black/5 text-black" : "hover:bg-white/5 text-white"
                                                    )}
                                                  >
                                                    See profile
                                                  </Link>
                                                  {(reply.user?.clerk_id === user?.id || opinion.user?.clerk_id === user?.id || isAdmin) && (
                                                    <button
                                                      onClick={() => {
                                                        if (window.confirm('Delete this reply permanently?')) {
                                                          deleteComment.mutate(reply.id)
                                                        }
                                                        setOpenDropdownId(null)
                                                      }}
                                                      className="block px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 transition-colors text-left w-full"
                                                    >
                                                      Delete
                                                    </button>
                                                  )}
                                                </Popover.Content>
                                              </Popover.Portal>
                                            </Popover.Root>
                                        </div>
                                      </div>
                                      <p 
                                        className={cn(
                                          "text-[12.5px] mt-1.5 leading-relaxed font-normal",
                                          isDayMode ? "text-[#000000e6]" : "text-white/90"
                                        )}
                                        style={{ fontFamily: "-apple-system, system-ui, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', 'Fira Sans', Ubuntu, Oxygen, 'Oxygen Sans', Cantarell, 'Droid Sans', 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Lucida Grande', Helvetica, Arial, sans-serif" }}
                                      >
                                        <span className="text-blue-500 font-semibold mr-1">@{comment.user?.full_name || 'Member'}</span>
                                        {reply.body}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-4 mt-1.5 ml-2 text-[11px] font-semibold tracking-tight">
                                      <button 
                                        onClick={() => toggleCommentLike.mutate({ commentId: reply.id, isLiked: !!reply.user_liked })}
                                        className={cn(
                                          "transition-all flex items-center gap-1",
                                          reply.user_liked 
                                            ? "text-blue-500" 
                                            : (isDayMode ? "text-black/40 hover:text-blue-500" : "text-white/40 hover:text-blue-400")
                                        )}
                                      >
                                        <Heart className={cn("w-3.5 h-3.5", reply.user_liked && "fill-current")} />
                                        Like {reply.like_count > 0 && <span className="ml-1 opacity-70 font-normal">({reply.like_count})</span>}
                                      </button>
                                      <div className="w-px h-3 bg-black/10 dark:bg-white/10" />
                                      <button 
                                        onClick={() => setReplyingTo({ id: comment.id, name: reply.user?.full_name || 'User' })} 
                                        className={cn(
                                           "transition-colors flex items-center gap-1",
                                           isDayMode ? "text-black/40 hover:text-black/70" : "text-white/40 hover:text-white/70"
                                        )}
                                      >
                                        <MessageSquare className="w-3.5 h-3.5" />
                                        Reply
                                      </button>
                                    </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  
                  {commentsTree.length > visibleCommentsCount && (
                    <button
                      onClick={() => setVisibleCommentsCount(prev => prev + 5)}
                      className={cn(
                        "mt-2 text-[13px] font-semibold transition-colors hover:underline text-left",
                        isDayMode ? "text-black/60 hover:text-black" : "text-white/60 hover:text-white"
                      )}
                    >
                      Load more comments
                    </button>
                  )}
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </article>

      {/* ── Lightbox ────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
            onClick={() => setLightboxImage(null)}
          >
            <button className="absolute top-6 right-6 w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white/60 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
            <motion.img 
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              src={lightboxImage} 
              alt="Fullscreen" 
              className="max-w-full max-h-[90vh] object-contain rounded-xl shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Helpers Modal ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {showHelpersModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setShowHelpersModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className={cn(
                "relative w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden border flex flex-col max-h-[80vh]",
                isDayMode ? "bg-white border-black/10" : "bg-[#111111] border-white/10"
              )}
            >
              <div className={cn("p-4 border-b flex items-center justify-between", isDayMode ? "border-black/10" : "border-white/10")}>
                <h3 className={cn("font-bold text-sm", isDayMode ? "text-black" : "text-white")}>
                  Developers who offered help
                </h3>
                <button onClick={() => setShowHelpersModal(false)} className={cn("p-1 rounded-full transition-colors", isDayMode ? "hover:bg-black/5" : "hover:bg-white/10")}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="overflow-y-auto p-4 flex flex-col gap-3">
                {isLoadingHelpers ? (
                  <div className="py-8 text-center text-xs opacity-50 flex flex-col items-center gap-2">
                     <div className="w-4 h-4 rounded-full border-2 border-brand-cyan border-t-transparent animate-spin" />
                     Loading helpers...
                  </div>
                ) : helpers && helpers.length > 0 ? (
                  helpers.map((h: any) => (
                    <Link key={h.id} href={`/profile/${h.id}`} className={cn("flex items-center gap-3 p-2 rounded-xl transition-colors", isDayMode ? "hover:bg-black/5" : "hover:bg-white/5")}>
                      <Image src={h.avatar_url || '/default-avatar.png'} alt="" width={40} height={40} className="rounded-full bg-black/20" />
                      <div>
                        <div className={cn("font-bold text-sm", isDayMode ? "text-black" : "text-white")}>{h.full_name || 'Anonymous'}</div>
                        <div className={cn("text-xs opacity-50")}>@{h.username || h.id.substring(0, 8)}</div>
                      </div>
                    </Link>
                  ))
                ) : (
                  <div className="py-8 text-center text-xs opacity-50">No one has offered help yet.</div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Likers Modal ────────────────────────────────────────────────── */}
      <AnimatePresence>
        {showLikers && <>
          <motion.div className="fixed inset-0 z-[80] bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowLikers(false)} />
          <motion.aside 
            initial={isMobile ? { y: '100%' } : { x: '100%' }} 
            animate={isMobile ? { y: 0 } : { x: 0 }} 
            exit={isMobile ? { y: '100%' } : { x: '100%' }} 
            transition={{ type: 'spring', damping: 28, stiffness: 200 }} 
            className="fixed right-0 top-0 z-[81] h-full w-full max-w-sm flex flex-col border-l border-white/10 bg-[#120d10] shadow-2xl max-sm:top-auto max-sm:bottom-0 max-sm:h-[70vh] max-sm:max-w-none max-sm:rounded-t-2xl"
            data-lenis-prevent
          >
            <div className="shrink-0 mb-2 flex items-center justify-between p-6 pb-2">
              <div>
                <h3 className="font-manrope text-lg font-semibold text-white">Liked by</h3>
                <p className="text-xs text-white/40">{likeCount} {likeCount === 1 ? 'person' : 'people'}</p>
              </div>
              <button onClick={() => setShowLikers(false)} className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div 
              className="flex-1 overflow-y-auto p-6 pt-2 space-y-4 touch-pan-y overscroll-contain"
              style={{ overscrollBehavior: 'contain' }}
              data-lenis-prevent
              onScroll={(e) => {
                const target = e.currentTarget;
                if (target.scrollHeight - target.scrollTop <= target.clientHeight + 100) {
                  if (hasNextPage && !isFetchingNextPage) fetchNextPage();
                }
              }}
            >
              {likers.map((user, i) => (
                <Link key={`${user.id}-${i}`} href={`/profile/${user.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/5">
                  <img src={user.avatar_url || '/placeholder-avatar.png'} alt="" className="h-10 w-10 rounded-full object-cover" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-white">{user.full_name}</span>
                    <span className="block truncate text-xs text-white/45">{user.tagline || user.username || 'Developer'}</span>
                  </span>
                </Link>
              ))}
              {isFetchingNextPage && <div className="text-center py-4 text-xs text-white/40">Loading more...</div>}
            </div>
          </motion.aside>
        </>}
      </AnimatePresence>

      <EditOpinionModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        opinion={opinion}
      />
    </>
  )
}

