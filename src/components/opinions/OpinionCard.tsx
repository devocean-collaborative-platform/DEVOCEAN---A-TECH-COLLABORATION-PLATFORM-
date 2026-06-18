'use client'

import React, { useState, useMemo, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { Heart, MessageSquare, Share2, MoreHorizontal, Bookmark, X, Send, Trash2, Edit2 } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query'
import { useUser } from '@clerk/nextjs'
import { motion, AnimatePresence } from 'framer-motion'
import { OpinionFeedItem, UIComment } from '@/types/opinion.types'
import { useOptimisticOpinionLike } from '@/hooks/useOptimisticOpinionLike'
import { Pill } from '@/components/ui/Pill'
import { cn } from '@/lib/utils/cn'
import { ShieldAlert } from 'lucide-react'
import { VerifiedBadge } from '@/components/ui/VerifiedBadge'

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
        <span key={i} className={cn(
          "hover:underline cursor-pointer transition-colors font-bold",
          isDayMode ? "text-purple-600 hover:text-purple-700" : "text-purple-400 hover:text-purple-300"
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

    return (
      <div className="mt-3 relative w-full h-48 sm:h-64 md:h-96 overflow-hidden rounded-none">
        <Image src={urls[0]} alt="" fill sizes="(max-width: 768px) 100vw, 800px" className={cn(baseClasses)} onClick={() => onImageClick(urls[0])} />
      </div>
    )
  
  if (urls.length === 2) {
    return (
      <div className="mt-3 grid grid-cols-2 gap-2 h-32 sm:h-48 md:h-64">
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
      <div className="mt-3 grid grid-cols-2 gap-2 h-32 sm:h-48 md:h-64">
        <div className="relative w-full h-full col-span-1 row-span-2">
          <Image src={urls[0]} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={cn(baseClasses)} onClick={() => onImageClick(urls[0])} />
        </div>
        <div className="flex flex-col gap-2">
          <div className="relative w-full h-[calc(50%-4px)]">
            <Image src={urls[1]} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={cn(baseClasses)} onClick={() => onImageClick(urls[1])} />
          </div>
          <div className="relative w-full h-[calc(50%-4px)]">
            <Image src={urls[2]} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={cn(baseClasses)} onClick={() => onImageClick(urls[2])} />
          </div>
        </div>
      </div>
    )
  }

  // 4 or more
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 h-32 sm:h-48 md:h-64">
      {urls.slice(0, 4).map((url, i) => (
        <div key={i} className="relative h-full w-full">
          <Image src={url} alt="" fill sizes="(max-width: 768px) 50vw, 400px" className={baseClasses} onClick={() => onImageClick(url)} />
          {i === 3 && urls.length > 4 && (
            <div 
              className="absolute inset-0 bg-black/60 rounded-xl flex items-center justify-center cursor-pointer pointer-events-none"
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
  const [isDeleting, setIsDeleting] = useState(false)
  const [isSaved, setIsSaved] = useState(!!opinion.user_saved)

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
      if (!res.ok) throw new Error('Failed to post comment')
      return res.json() as Promise<UIComment>
    },
    onSuccess: (newComment) => {
      queryClient.setQueryData(['opinions', opinion.id, 'comments'], (old: UIComment[] = []) => {
        return [...old, newComment]
      })
      queryClient.invalidateQueries({ queryKey: ['opinions'] })
      setCommentInput('')
      setReplyingTo(null)
    }
  })

  const toggleCommentLike = useMutation({
    mutationFn: async ({ commentId, isLiked }: { commentId: string, isLiked: boolean }) => {
      const res = await fetch(`/api/opinions/${opinion.id}/comments/like`, {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ comment_id: commentId })
      })
      if (!res.ok) throw new Error('Failed to like comment')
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
    onError: (err, variables, context) => {
      if (context?.previousComments) {
        queryClient.setQueryData(['opinions', opinion.id, 'comments'], context.previousComments)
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
    onError: (err, variables, context) => {
      if (context) setIsSaved(context.prevSaved)
      toast.error('Failed to save opinion')
    },
    onSuccess: (data) => {
      setIsSaved(data.saved)
      if (data.saved) {
        toast.success('Opinion saved to your bookmarks')
      } else {
        toast.success('Opinion removed from bookmarks')
      }
      queryClient.invalidateQueries({ queryKey: ['opinions'] })
    }
  })

  return (
    <>
      <article 
        id={`opinion-${opinion.id}`}
        className={cn(
          "relative overflow-hidden group scroll-mt-24 transition-all duration-500",
          isDayMode 
            ? "bg-white border-b border-black/5 p-4 sm:p-8 last:border-b-0" 
            : "neumorphic-container rounded-[1.5rem] p-4 sm:p-6"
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
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Link href={`/profile/${opinion.user.id}`} className={cn(
              "shrink-0 w-10 h-10 shadow-lg relative overflow-hidden rounded-full",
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
            <div>
              <Link href={`/profile/${opinion.user.id}`} className="truncate block max-w-[200px] sm:max-w-[300px]">
                <h4 className={cn(
                  "font-semibold text-[13px] sm:text-sm leading-tight flex items-center gap-1.5",
                  isDayMode ? "text-black" : "text-foreground"
                )}>
                  {opinion.user.full_name}
                  <VerifiedBadge 
                    tier={opinion.user.subscription_tier} 
                    isAdmin={opinion.user.is_admin} 
                    isVerified={opinion.user.is_verified}
                    size="sm" 
                  />
                  <span className={cn(
                    "font-normal text-xs ml-1",
                    isDayMode ? "text-black/40" : "text-muted-foreground"
                  )}>@{opinion.user.username}</span>
                </h4>
              </Link>
              <div className="flex items-center gap-2 mt-0.5">
                {opinion.user.primary_domain && (
                  <span className={cn(
                    "text-[11px] font-bold tracking-wider uppercase truncate max-w-[120px]",
                    isDayMode ? "text-purple-600" : "text-purple-400/90"
                  )}>
                    {opinion.user.primary_domain}
                  </span>
                )}
                {opinion.user.primary_domain && <span className={isDayMode ? "text-black/10" : "text-white/20"}>•</span>}
                <span className={cn(
                  "text-xs whitespace-nowrap",
                  isDayMode ? "text-black/40" : "text-muted-foreground"
                )}>
                  {formatDistanceToNow(new Date(opinion.created_at), { addSuffix: true })}
                </span>
              </div>
              {(opinion.user as any).tagline && (
                <p className={cn(
                  "text-[11px] mt-1 line-clamp-1 italic max-w-[250px]",
                  isDayMode ? "text-black/30" : "text-white/40"
                )}>
                  "{opinion.user.tagline}"
                </p>
              )}
            </div>
          </div>
          
          <div className="relative">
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
                    onClick={() => { setShowOptions(false); alert("Edit post functionality coming soon!") }}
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
        <div className="mt-6">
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
                "text-[13px] sm:text-[14px] leading-[1.7] tracking-[0.01em] whitespace-pre-wrap break-words",
                "font-[system-ui,'Segoe_UI',Roboto,'Helvetica_Neue',Arial,sans-serif]",
                "[word-spacing:0.04em]",
                isDayMode ? "text-black/85 font-normal" : "text-white/85 font-light"
              )}>
                {parseBodyText(opinion.body, isDayMode)}
              </p>
            </motion.div>
            
            {isLongText && (
              <button 
                onClick={() => setIsReadMore(!isReadMore)}
                className={cn(
                  "text-[15px] font-semibold mt-2",
                  isDayMode ? "text-purple-600 hover:text-purple-700" : "text-purple-400 hover:text-purple-300"
                )}
              >
                {isReadMore ? 'Show less' : '...see more'}
              </button>
            )}
          </div>

          {/* ── Images Grid ──────────────────────────────────────────────── */}
          {opinion.image_urls && (
            <ImageGrid urls={opinion.image_urls} onImageClick={setLightboxImage} />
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
                 <Pill key={tag} label={`#${tag}`} className="bg-purple-500/10 text-purple-400 text-[11px] hover:bg-purple-500/20 cursor-pointer font-bold tracking-wider" />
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
        <div className={cn(
          "mt-8 pt-4 flex items-center justify-between border-t",
          isDayMode ? "border-black/5" : "border-white/5"
        )}>
          <div className="flex items-center gap-8">
            <button 
              onClick={(e) => { e.stopPropagation(); toggleLike(); }}
              className={cn(
                "flex items-center gap-2 text-xs font-black transition-all group/btn",
                isLiked 
                  ? "text-red-500" 
                  : (isDayMode ? "text-black/30 hover:text-red-500" : "text-muted-foreground hover:text-red-500")
              )}
            >
              <Heart className={cn("w-5 h-5 transition-transform group-hover/btn:scale-110", isLiked && "fill-current animate-bounce")} />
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
            onClick={(e) => { e.stopPropagation(); toggleSave.mutate(); }}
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
              className="overflow-hidden mt-3 pt-4"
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
                  <div className="relative group/input">
                    <input 
                      type="text" 
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendComment()}
                      placeholder={replyingTo ? "Write a reply..." : "Add to the discussion..."}
                      className={cn(
                        "w-full rounded-xl py-2 pl-4 pr-12 text-[12px] transition-all focus:outline-none focus:ring-2",
                        isDayMode 
                          ? "bg-black/[0.03] text-black placeholder-black/20 focus:ring-purple-500/10 focus:bg-white border border-transparent focus:border-purple-500/20 shadow-inner" 
                          : "bg-white/5 text-foreground placeholder-white/20 focus:ring-purple-500/20 focus:bg-white/10 border border-white/5 shadow-inner"
                      )}
                      disabled={postComment.isPending}
                    />
                    <button 
                      onClick={handleSendComment}
                      disabled={postComment.isPending || !commentInput.trim()}
                      className={cn(
                        "absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-all shadow-lg active:scale-95",
                        commentInput.trim() ? "bg-purple-600 text-white shadow-purple-500/20" : "bg-black/10 text-black/20"
                      )}
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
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
                  commentsTree.map(comment => (
                    <div key={comment.id} className="flex gap-4">
                      <Link href={`/profile/${comment.user?.id || '#'}`} className={cn(
                        "w-8 h-8 shrink-0 shadow-sm block relative overflow-hidden rounded-full",
                        !isDayMode && "avatar-glow"
                      )}>
                        <Image 
                          src={comment.user?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.user?.id || comment.id}`} 
                          alt="" 
                          fill 
                          sizes="32px" 
                          className="object-cover" 
                        />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <div className={cn(
                          "rounded-2xl rounded-tl-sm px-3 py-2 sm:px-4 sm:py-3 transition-colors",
                          isDayMode 
                            ? "bg-black/[0.02] border border-black/5 hover:bg-black/[0.04]" 
                            : "bg-white/[0.03] border border-white/5 hover:bg-white/[0.05]"
                        )}>
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              <Link href={`/profile/${comment.user?.id || '#'}`} className={cn(
                                "font-bold text-[13px] tracking-wide hover:underline decoration-current/30 truncate",
                                isDayMode ? "text-black" : "text-foreground"
                              )}>
                                {comment.user?.full_name || 'Member'}
                              </Link>
                              <span className={cn(
                                "text-[9px] uppercase tracking-wider font-bold opacity-40",
                                isDayMode ? "text-black" : "text-white"
                              )}>
                                @{comment.user?.username}
                              </span>
                            </div>
                            <span className={cn("text-[9px] font-medium opacity-30", isDayMode ? "text-black" : "text-white")}>
                              {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                            </span>
                          </div>
                          <p className={cn(
                            "text-[11px] sm:text-[12px] leading-relaxed break-words whitespace-pre-wrap",
                            isDayMode ? "text-black/70" : "text-foreground/80"
                          )}>
                            {comment.body}
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-6 mt-2 ml-4 text-[11px] font-bold tracking-tight">
                          <button 
                            onClick={() => toggleCommentLike.mutate({ commentId: comment.id, isLiked: !!comment.user_liked })}
                            className={cn(
                              "transition-all flex items-center gap-1.5",
                              comment.user_liked 
                                ? "text-red-500" 
                                : (isDayMode ? "text-black/30 hover:text-red-500" : "text-white/20 hover:text-red-400")
                            )}
                          >
                            <Heart className={cn("w-3.5 h-3.5", comment.user_liked && "fill-current")} />
                            {comment.like_count > 0 && comment.like_count}
                          </button>
                          <button 
                            onClick={() => setReplyingTo({ id: comment.id, name: comment.user?.full_name || 'User' })} 
                            className={cn(
                              "transition-colors",
                              isDayMode ? "text-black/30 hover:text-purple-600" : "text-white/20 hover:text-purple-400"
                            )}
                          >
                            Reply
                          </button>
                          {(comment.user?.clerk_id === user?.id || opinion.user?.clerk_id === user?.id || isAdmin) && (
                            <button 
                              onClick={() => {
                                if (window.confirm('Delete this comment permanently?')) {
                                  deleteComment.mutate(comment.id)
                                }
                              }}
                              className="text-red-500/40 hover:text-red-500 transition-colors ml-auto"
                              title="Delete comment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Nested Replies */}
                        {comment.replies && comment.replies.length > 0 && (
                          <div className="mt-4 flex flex-col gap-4">
                            {comment.replies.map(reply => (
                              <div key={reply.id} className="flex gap-4">
                                <Link href={`/profile/${reply.user?.id || '#'}`} className={cn(
                                  "w-8 h-8 shrink-0 shadow-sm block relative overflow-hidden rounded-full",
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
                                    <div className={cn(
                                      "rounded-2xl rounded-tl-sm px-3 py-2 sm:px-4 sm:py-3 border transition-colors",
                                      isDayMode 
                                        ? "bg-black/[0.04] border-black/5" 
                                        : "bg-white/[0.04] border-white/5"
                                    )}>
                                      <div className="flex items-center justify-between mb-1">
                                        <Link href={`/profile/${reply.user?.id || '#'}`} className={cn(
                                          "text-[12px] font-bold truncate hover:underline decoration-current/30",
                                          isDayMode ? "text-black" : "text-white/90"
                                        )}>
                                          {reply.user?.full_name || 'Member'}
                                        </Link>
                                        <span className={cn("text-[9px] font-medium opacity-30", isDayMode ? "text-black" : "text-white")}>
                                          {formatDistanceToNow(new Date(reply.created_at))} ago
                                        </span>
                                      </div>
                                      <p className={cn(
                                        "text-[12px] leading-relaxed",
                                        isDayMode ? "text-black/60" : "text-white/70"
                                      )}>
                                        {reply.body}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-5 mt-1.5 ml-3 text-[10px] font-bold tracking-tight">
                                      <button 
                                        onClick={() => toggleCommentLike.mutate({ commentId: reply.id, isLiked: !!reply.user_liked })}
                                        className={cn(
                                          "transition-all flex items-center gap-1.5",
                                          reply.user_liked 
                                            ? "text-red-500" 
                                            : (isDayMode ? "text-black/30 hover:text-red-500" : "text-white/20 hover:text-red-400")
                                        )}
                                      >
                                        <Heart className={cn("w-3 h-3", reply.user_liked && "fill-current")} />
                                        {reply.like_count > 0 && reply.like_count}
                                      </button>
                                      <button 
                                        onClick={() => setReplyingTo({ id: comment.id, name: reply.user?.full_name || 'User' })} 
                                        className={cn(
                                           "transition-colors",
                                           isDayMode ? "text-black/30 hover:text-purple-600" : "text-white/20 hover:text-purple-400"
                                        )}
                                      >
                                        Reply
                                      </button>
                                      {(reply.user?.clerk_id === user?.id || opinion.user?.clerk_id === user?.id || isAdmin) && (
                                        <button 
                                          onClick={() => {
                                            if (window.confirm('Delete this reply permanently?')) {
                                              deleteComment.mutate(reply.id)
                                            }
                                          }}
                                          className="text-red-500/40 hover:text-red-500 transition-colors ml-auto"
                                          title="Delete reply"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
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
    </>
  )
}

