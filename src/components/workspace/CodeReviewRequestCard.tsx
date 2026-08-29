import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { GitPullRequest, CheckCircle2, XCircle, MessageSquare, ExternalLink, ChevronDown, ChevronUp, Clock, Send, Trash2, Copy, Check, AtSign } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@clerk/nextjs'

interface CodeReviewRequestCardProps {
  message: any
  currentUserId: string
  members: any[]
  workspaceId: string
  variant?: 'chat' | 'panel'
}

function SyntaxLine({ line }: { line: string }) {
  const parts = line.split(/(\/\/.*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:const|let|var|function|return|class|public|private|static|async|await|if|else|new|import|from|export|interface|type|void|true|false|null|undefined)\b|\b\d+(?:\.\d+)?\b)/g)
  return <>{parts.map((part, index) => {
    const className = part.startsWith('//')
      ? 'text-emerald-400/80 italic'
      : /^['"]/.test(part)
        ? 'text-amber-300'
        : /^(const|let|var|function|return|class|public|private|static|async|await|if|else|new|import|from|export|interface|type|void|true|false|null|undefined)$/.test(part)
          ? 'text-fuchsia-300'
          : /^\d/.test(part)
            ? 'text-sky-300'
            : 'text-slate-200'
    return <span key={`${part}-${index}`} className={className}>{part}</span>
  })}</>
}

function MentionText({ text }: { text: string }) {
  return <>{text.split(/(@[\w.-]+)/g).map((part, index) => part.startsWith('@')
    ? <span key={index} className="font-medium text-emerald-400">{part}</span>
    : <React.Fragment key={index}>{part}</React.Fragment>)}</>
}

export function CodeReviewRequestCard({ message, currentUserId, members, workspaceId, variant = 'chat' }: CodeReviewRequestCardProps) {
  const { getToken } = useAuth()
  const [isExpanded, setIsExpanded] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState<any[]>([])
  const [newComment, setNewComment] = useState('')
  const [isPosting, setIsPosting] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Parse the code review data from message content
  let reviewData: any = null
  try {
    reviewData = JSON.parse(message.decryptedContent || message.content)
  } catch (e) {
    return null
  }

  if (reviewData.type !== 'code_review_request') return null

  const { title, prNumber, branch, githubPrUrl, description, reviewerIds, requestedBy, status: initialStatus, approvalStatus: initialApprovalStatus } = reviewData.payload || {}
  
  // Use state for optimistic updates and real-time syncing
  const [status, setStatus] = useState(initialStatus || 'pending')
  const [approvalStatus, setApprovalStatus] = useState<Record<string, string>>(initialApprovalStatus || {})

  const creatorId = requestedBy || message.user_id || message.sender_id || message.senderId;
  const isCreator = currentUserId === creatorId;
  const isReviewer = reviewerIds?.includes(currentUserId);
  const currentUserMember = members.find(m => 
    (m?.user?.id === currentUserId) || 
    (m?.users?.id === currentUserId) || 
    (m?.user_id === currentUserId) || 
    (m?.id === currentUserId)
  );
  const isWorkspaceAdminOrOwner = currentUserMember?.role === 'admin' || currentUserMember?.role === 'owner';
  const canComment = Boolean(currentUserMember);

  // Fetch the latest state from the database and enable real-time syncing
  useEffect(() => {
    if (!reviewData?.payload?.reviewId) return

    let isSubscribed = true
    let channel: any = null

    const setupRealtime = async () => {
      try {
        let token: string | null = null
        try {
          token = await getToken({ template: 'supabase' })
        } catch (e) {
          if (process.env.NODE_ENV === 'development') {
            console.warn('[CodeReview] Clerk JWT Template "supabase" is missing.')
          }
        }

        if (!isSubscribed) return

        // ✅ Use the shared singleton client — auth set via setAuth, no new WebSocket
        const supabase = createClient()

        if (token) {
          await supabase.realtime.setAuth(token)
        }

        // 1. Fetch current status & approval_status directly from the API to bypass RLS issues
        try {
          const res = await fetch(`/api/code-review/status?reviewId=${reviewData.payload.reviewId}`)
          if (res.ok) {
            const data = await res.json()
            if (isSubscribed) {
              if (data.status) setStatus(data.status)
              if (data.approval_status) setApprovalStatus(data.approval_status)
            }
          }
        } catch (fetchErr) {
          if (process.env.NODE_ENV === 'development') {
            console.warn('Error fetching latest code review status:', fetchErr)
          }
        }

        if (!isSubscribed) return

        // 2. Subscribe to real-time updates for this code review request
        channel = supabase
          .channel(`review-sync-${reviewData.payload.reviewId}`)
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'code_review_requests',
              filter: `review_id=eq.${reviewData.payload.reviewId}`
            },
            (payload) => {
              const newRecord = payload.new as any
              if (newRecord) {
                if (newRecord.status) setStatus(newRecord.status)
                if (newRecord.approval_status) setApprovalStatus(newRecord.approval_status)
              }
            }
          )
          .subscribe()
          
        // 3. Fallback Polling (polls every 5s while pending)
        const pollInterval = setInterval(async () => {
          if (!isSubscribed) return
          try {
            const res = await fetch(`/api/code-review/status?reviewId=${reviewData.payload.reviewId}`)
            if (res.ok) {
              const data = await res.json()
              if (isSubscribed) {
                if (data.status) setStatus(data.status)
                if (data.approval_status) setApprovalStatus(data.approval_status)
              }
            }
          } catch (e) {}
        }, 5000)

        // Attach interval ID to channel object for cleanup
        ;(channel as any)._pollInterval = pollInterval
          
      } catch (err) {
        if (process.env.NODE_ENV === 'development') {
          console.warn('CodeReview setupRealtime error:', err)
        }
      }
    }

    setupRealtime()

    return () => {
      isSubscribed = false
      if (channel) {
        if ((channel as any)._pollInterval) clearInterval((channel as any)._pollInterval)
        // ✅ Use removeChannel (not just unsubscribe) for proper cleanup
        void createClient().removeChannel(channel)
      }
    }
  }, [reviewData?.payload?.reviewId, getToken])

  const handleAction = async (action: 'approve' | 'request_changes') => {
    setIsSubmitting(true)
    try {
      // Optimistic update
      const newApprovalStatus = { ...approvalStatus, [currentUserId]: action === 'approve' ? 'approved' : 'changes_requested' }
      setApprovalStatus(newApprovalStatus)
      
      const res = await fetch('/api/code-review/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewId: reviewData.payload.reviewId,
          workspaceId,
          action
        })
      })

      if (!res.ok) throw new Error('Action failed')
        
      const result = await res.json()
      if (result.status) setStatus(result.status)
      if (result.approvalStatus) setApprovalStatus(result.approvalStatus)

    } catch (err) {
      if (process.env.NODE_ENV === 'development') {
        console.warn(err)
      }
      // Revert on error
      setApprovalStatus(initialApprovalStatus || {})
    } finally {
      setIsSubmitting(false)
    }
  }

  const fetchComments = async () => {
    try {
      const res = await fetch(`/api/code-review/comment?reviewId=${reviewData.payload.reviewId}`)
      if (res.ok) {
        const data = await res.json()
        setComments(data.comments || [])
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    if (!showComments) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [showComments])

  useEffect(() => {
    if (showComments) {
      fetchComments()
    }
  }, [showComments, reviewData.payload.reviewId])

  const handlePostComment = async () => {
    if (!newComment.trim()) return
    setIsPosting(true)
    try {
      const res = await fetch('/api/code-review/comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewId: reviewData.payload.reviewId,
          workspaceId,
          text: newComment.trim()
        })
      })
      if (res.ok) {
        setNewComment('')
        fetchComments()
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsPosting(false)
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    try {
      const res = await fetch(`/api/code-review/comment?commentId=${commentId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        fetchComments()
      }
    } catch (err) {
      console.error(err)
    }
  }

  const myStatus = approvalStatus[currentUserId]

  const copySnippet = async () => {
    try {
      await navigator.clipboard.writeText(description || '')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className={cn(
      "group relative w-full min-w-0 rounded-lg bg-[#0A0A0A]/90 backdrop-blur-2xl overflow-hidden mt-2 shadow-2xl font-mona animate-in fade-in slide-in-from-bottom-4",
      variant === 'panel'
        ? "max-w-none"
        : "max-w-[82vw] sm:max-w-[420px] lg:max-w-[520px]"
    )}>
      {/* Dynamic Shine Layer */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-1000 pointer-events-none" />
      
      {/* Glassmorphic Glow */}
      <div className="absolute -inset-[1px] bg-gradient-to-br from-white/10 to-transparent rounded-lg pointer-events-none opacity-50 group-hover/card:opacity-100 transition-opacity" />

      {/* Header */}
      <div className="relative p-2.5 sm:p-3 border-b border-white/5 bg-white/[0.03] flex items-start gap-2 sm:gap-4">
        <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-gradient-to-br from-[#625DF5]/20 to-[#625DF5]/5 flex items-center justify-center flex-shrink-0 border border-[#625DF5]/30 shadow-[0_0_20px_rgba(98,93,245,0.15)] ring-1 ring-white/10">
          <GitPullRequest className="w-3.5 h-3.5 sm:w-5.5 sm:h-5.5 text-[#625DF5]" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 mb-1 sm:mb-1.5">
            <span className="text-[6px] sm:text-[8px] font-mona font-bold text-[#625DF5] uppercase tracking-[0.25em] bg-[#625DF5]/10 px-1.5 py-0.5 rounded-full border border-[#625DF5]/20">
              PR_REVIEW
            </span>
            {status === 'approved' && (
              <span className="text-[6px] sm:text-[8px] font-mona font-bold text-green-400 uppercase tracking-widest bg-green-400/10 px-1.5 py-0.5 rounded-full border border-green-400/20 flex items-center gap-0.5 sm:gap-1">
                <CheckCircle2 className="w-2 h-2 sm:w-2.5 sm:h-2.5" /> STABLE
              </span>
            )}
            {status === 'changes_requested' && (
              <span className="text-[6px] sm:text-[8px] font-mona font-bold text-red-400 uppercase tracking-widest bg-red-400/10 px-1.5 py-0.5 rounded-full border border-red-400/20 flex items-center gap-0.5 sm:gap-1">
                <XCircle className="w-2 h-2 sm:w-2.5 sm:h-2.5" /> REVISE
              </span>
            )}
            {status === 'pending' && (
              <span className="text-[6px] sm:text-[8px] font-mona font-bold text-amber-400 uppercase tracking-widest bg-amber-400/10 px-1.5 py-0.5 rounded-full border border-amber-400/20 flex items-center gap-0.5 sm:gap-1">
                <Clock className="w-2 h-2 sm:w-2.5 sm:h-2.5 animate-pulse" /> PENDING
              </span>
            )}
          </div>
          <h3 className="text-[10px] sm:text-xs lg:text-sm font-mona font-normal text-white line-clamp-2 leading-snug">
            {prNumber ? <span className="text-white/40 mr-1">#{prNumber}</span> : ''}{title || 'Code Review'}
          </h3>
          {branch && (
            <div className="flex items-center gap-2 mt-0.5 sm:mt-1">
              <div className="text-[7px] sm:text-[9px] font-mono text-white/40 bg-white/[0.03] px-1 py-0.5 rounded border border-white/5 flex items-center gap-1">
                <span className="w-1 h-1 rounded-full bg-[#625DF5]" /> {branch.trim()}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modern Code Preview */}
      {description && (
        <div className="relative border-b border-white/5 bg-black/40 group/preview">
          <div className="p-2 sm:p-3">
            <div className="flex items-center justify-between mb-1.5 sm:mb-2">
              <div className="flex items-center gap-1 sm:gap-1.5">
                <div className="flex gap-0.5 sm:gap-1">
                  <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-red-500/30" />
                  <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-yellow-500/30" />
                  <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-green-500/30" />
                </div>
                <span className="text-[6px] sm:text-[8px] font-mona font-bold text-white/30 uppercase tracking-[0.2em]">CODE_SNIPPET</span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={copySnippet} className="text-[7px] sm:text-[8px] text-white/50 hover:text-white flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white/5" title="Copy code">
                  {copied ? <Check className="w-2.5 h-2.5 text-emerald-400" /> : <Copy className="w-2.5 h-2.5" />}
                  {copied ? 'COPIED' : 'COPY'}
                </button>
                <button onClick={() => setIsExpanded(!isExpanded)} className="text-[7px] sm:text-[8px] text-white/40 hover:text-white flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-white/5">
                  {isExpanded ? <><ChevronUp className="w-2.5 h-2.5" /> LESS</> : <><ChevronDown className="w-2.5 h-2.5" /> MORE</>}
                </button>
              </div>
            </div>
            <div className={cn(
              "font-mono text-[8px] sm:text-[10px] whitespace-pre overflow-x-auto overflow-y-hidden relative leading-[1.65] py-1 border-l border-[#625DF5]/30 max-w-full",
              isExpanded ? "min-h-[160px] max-h-[320px]" : "min-h-[120px] max-h-[160px] sm:min-h-[140px] sm:max-h-[180px]"
            )}>
              {description.split('\n').map((line: string, index: number) => (
                <div key={`${line}-${index}`} className="flex min-w-max px-1.5 hover:bg-white/[0.03]">
                  <span className="w-7 shrink-0 select-none text-right pr-2 text-white/20">{index + 1}</span>
                  <code><SyntaxLine line={line} /></code>
                </div>
              ))}
              {!isExpanded && (
                <div className="absolute bottom-0 left-0 right-0 h-8 sm:h-12 bg-gradient-to-t from-[#0A0A0A] to-transparent pointer-events-none" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reviewers Matrix */}
      <div className="px-2.5 py-2 sm:px-3 sm:py-2.5 border-b border-white/5 bg-white/[0.01]">
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {reviewerIds?.map((rId: string) => {
            const member = members.find(m => 
              (m?.user?.id === rId) || 
              (m?.users?.id === rId) || 
              (m?.user_id === rId) || 
              (m?.id === rId)
            )
            const u = member?.user || member?.users || member
            const avatarUrl = u?.avatar_url
            const fullName = u?.full_name || 'Member'
            const rStatus = approvalStatus[rId] || 'pending'
            return (
              <div key={rId} className={cn(
                "group/rev flex items-center gap-1 sm:gap-2 bg-white/[0.03] rounded-full pl-0.5 pr-1.5 sm:pr-3 py-0.5 sm:py-1 border border-white/5 transition-all hover:bg-white/[0.06] hover:border-[#625DF5]/20 hover:scale-105",
                rStatus === 'approved' && "border-green-500/30 bg-green-500/5",
                rStatus === 'changes_requested' && "border-red-500/30 bg-red-500/5"
              )}>
                <div className="w-4 h-4 sm:w-6 sm:h-6 rounded-full bg-white/10 overflow-hidden ring-1 ring-white/10 shadow-lg flex items-center justify-center shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} className="w-full h-full object-cover transition-transform group-hover/rev:scale-110" alt="" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[6px] sm:text-[8px] font-bold text-white/40 bg-white/5">
                      {fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="flex flex-col">
                  <span className="text-[7px] sm:text-[9px] font-lexend font-medium text-white/80 leading-none mb-0.5 truncate max-w-[65px] sm:max-w-[80px]">
                    {fullName.split(' ')[0]}
                  </span>
                  <div className="flex items-center gap-1">
                    {rStatus === 'approved' && <span className="text-[5px] sm:text-[7px] font-mona font-bold text-green-400/75 uppercase">APPROVED</span>}
                    {rStatus === 'changes_requested' && <span className="text-[5px] sm:text-[7px] font-mona font-bold text-red-400/75 uppercase">CHANGES</span>}
                    {rStatus === 'pending' && <span className="text-[5px] sm:text-[7px] font-mona font-bold text-white/30 uppercase">PENDING</span>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Integrated Action Bar */}
      <div className="p-2 sm:p-2.5 bg-gradient-to-t from-white/[0.02] to-transparent backdrop-blur-xl flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <a 
            href={githubPrUrl || '#'} 
            target={githubPrUrl ? "_blank" : undefined}
            rel={githubPrUrl ? "noopener noreferrer" : undefined}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-lg text-[6px] sm:text-[8px] font-mona font-bold transition-all border shadow-2xl relative group/github w-auto justify-center",
              githubPrUrl 
                ? "text-white/40 hover:text-[#625DF5] hover:bg-[#625DF5]/10 border-white/5 hover:border-[#625DF5]/30" 
                : "text-white/10 pointer-events-none border-transparent"
            )}
          >
            <ExternalLink className="w-2.5 h-2.5 sm:w-3 sm:h-3 group-hover/github:rotate-12 transition-transform" />
            <span className="tracking-[0.1em]">GITHUB_SOURCE</span>
          </a>
        </div>
        
        <div className="flex items-center gap-1.5 w-auto shrink-0">
          {canComment ? (
            <button 
              onClick={() => setShowComments(!showComments)}
              className="flex items-center justify-center p-1.5 sm:p-2 rounded-lg transition-all border shadow-2xl relative text-green-500/80 hover:text-green-400 hover:bg-green-400/10 border-green-500/20 hover:border-green-400/40 mr-1"
              title="Open discussion"
            >
              <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5" /><span className="ml-1 hidden sm:inline text-[8px] font-mona font-bold">DISCUSS</span>
            </button>
          ) : (
            <button 
              onClick={() => setShowComments(true)}
              className="flex items-center justify-center p-1.5 sm:p-2 rounded-lg transition-all border shadow-2xl relative text-white/30 hover:text-white/50 hover:bg-white/5 border-white/10 mr-1"
              title="Open discussion"
            >
              <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </button>
          )}

          {isReviewer && status !== 'approved' && (
            <>
              <button 
                onClick={() => handleAction('request_changes')}
                disabled={isSubmitting || myStatus === 'changes_requested'}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-2 py-1 rounded-lg text-[6px] sm:text-[8px] font-mona font-bold text-red-400/80 hover:text-red-400 hover:bg-red-400/10 transition-all border border-red-400/20 hover:border-red-400/40 disabled:opacity-50 active:scale-95 uppercase tracking-widest"
              >
                <XCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                REVISE
              </button>
              <button 
                onClick={() => handleAction('approve')}
                disabled={isSubmitting || myStatus === 'approved'}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[6px] sm:text-[8px] font-mona font-bold text-white bg-gradient-to-br from-[#625DF5] to-[#4F46E5] hover:from-[#706CF6] hover:to-[#5A52E7] transition-all shadow-[0_4px_15px_rgba(98,93,245,0.3)] disabled:opacity-50 ring-1 ring-white/10 active:scale-95 uppercase tracking-widest"
              >
                <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                APPROVE
              </button>
            </>
          )}
        </div>
      </div>

      {showComments && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-stretch justify-end overflow-x-hidden bg-black/70 backdrop-blur-sm animate-in fade-in" onMouseDown={() => setShowComments(false)}>
          {!canComment ? (
            <div 
              className="h-full w-full max-w-[560px] bg-[#090a0d] border-l border-white/10 shadow-[-24px_0_60px_rgba(0,0,0,0.55)] flex flex-col p-8 items-center text-center relative overflow-hidden"
              onMouseDown={e => e.stopPropagation()}
            >
              <button onClick={() => setShowComments(false)} className="absolute top-4 right-4 text-white/30 hover:text-white transition-colors">
                <XCircle className="w-5 h-5" />
              </button>
              <div className="w-14 h-14 rounded-2xl bg-green-500/10 border border-green-500/20 flex items-center justify-center mb-6">
                <MessageSquare className="w-6 h-6 text-green-500" />
              </div>
              <h3 className="text-lg font-lexend font-bold text-white mb-3">Comments Restricted</h3>
              <p className="text-sm font-mona text-white/50 leading-relaxed mb-6">
                You can view comments here only if you are the task owner, an admin, or an assigned member.
              </p>
              <div className="w-full py-3 bg-white/[0.02] border-t border-white/5 mt-auto">
                <p className="text-[10px] font-mona text-white/30">Only assigned members and admins can comment.</p>
              </div>
            </div>
          ) : (
            <div 
              className="relative h-full w-full max-w-none bg-[#090a0d] border-l border-white/10 shadow-[-24px_0_60px_rgba(0,0,0,0.55)] flex flex-col overflow-hidden md:w-[80vw]"
              onMouseDown={e => e.stopPropagation()}
            >
              <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-green-500/50 to-transparent" />
              
              <div className="relative flex items-center justify-between px-5 py-4 pr-14 border-b border-white/[0.06] shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center shrink-0">
                    <MessageSquare className="w-4 h-4 text-green-400" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-lexend font-bold text-white">Review discussion</h3>
                    <p className="text-[10px] font-mona text-white/30 truncate max-w-[320px]">{title || 'Code review'} · {comments.length} replies</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {comments.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-green-500/15 border border-green-500/25 text-green-400 text-[10px] font-jetbrains font-bold">
                      {comments.length}
                    </span>
                  )}
                  <button onClick={() => setShowComments(false)} className="absolute right-3 top-3 z-20 p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-white/40 hover:text-white hover:border-white/20 transition-all">
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              <div className="flex min-h-0 flex-1 flex-col md:flex-row">
              <div className="shrink-0 max-h-[46%] overflow-y-auto border-b border-white/[0.06] px-5 py-4 md:max-h-none md:w-[58%] md:border-b-0"><p className="mb-2 text-[9px] font-jetbrains uppercase tracking-[.18em] text-violet-300/60">Review context</p><h4 className="font-lexend text-sm text-white">{title || 'Code review'}</h4>{description && <pre className="mt-3 overflow-x-auto border-l border-violet-400/35 pl-3 font-mono text-[11px] leading-relaxed text-white/60">{description.split('\n').map((line: string, index: number) => <span key={`${index}-${line}`} className="block whitespace-pre"><span className="mr-3 inline-block w-6 select-none text-right text-white/25">{index + 1}</span><SyntaxLine line={line} /></span>)}</pre>}</div>
              <div className="min-h-0 flex-1 overflow-y-auto p-5 flex flex-col gap-4 custom-scrollbar md:w-[42%] md:border-l md:border-white/[0.06]">
                {comments.map((comment: any) => {
                  const member = members.find(m => 
                    (m?.user?.id === comment.user_id) || 
                    (m?.users?.id === comment.user_id) || 
                    (m?.user_id === comment.user_id) || 
                    (m?.id === comment.user_id)
                  )
                  const u = member?.user || member?.users || member
                  const avatarUrl = u?.avatar_url
                  const fullName = u?.full_name || 'Member'
                  const isOwner = comment.user_id === currentUserId
                  const isAdmin = currentUserMember?.role === 'admin' || currentUserMember?.role === 'owner'

                  return (
                    <div key={comment.activity_id} className="relative flex gap-3 py-2 pl-3 before:absolute before:bottom-0 before:left-[24px] before:top-7 before:w-px before:bg-emerald-300/25 last:before:hidden">
                      <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 bg-white/[0.05] border border-white/[0.08]">
                        {avatarUrl ? (
                          <img src={avatarUrl} className="w-full h-full object-cover" alt="" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-white/40 font-bold bg-gradient-to-br from-green-500/20 to-emerald-500/20">
                            {fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between mb-1.5">
                          <span className="text-[11px] font-lexend font-bold text-white/80">
                            {fullName}
                            {isOwner && <span className="ml-1.5 text-[9px] text-green-400/60 font-normal">(you)</span>}
                          </span>
                        </div>
                        <div className="relative py-1 pr-8">
                          <p className="text-xs font-mona text-white/65 leading-relaxed whitespace-pre-wrap break-words">
                            <MentionText text={comment.details?.text || ''} />
                          </p>
                          {(isOwner || isAdmin) && (
                            <button 
                              onClick={() => handleDeleteComment(comment.activity_id)}
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition-all"
                              title="Delete comment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
                {comments.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                      <MessageSquare className="w-5 h-5 text-white/20" />
                    </div>
                    <p className="text-xs font-mona text-white/30">No comments yet.</p>
                    <p className="text-[10px] font-mona text-white/20">Type a comment and press Enter!</p>
                  </div>
                )}
              </div>
              </div>
              
              <div className="shrink-0 px-4 py-3 border-t border-white/[0.06] flex items-end gap-2">
                <button onClick={() => setNewComment(value => `${value}${value && !value.endsWith(' ') ? ' ' : ''}@`)} className="rounded-lg p-2 text-emerald-400/70 hover:bg-emerald-400/10 hover:text-emerald-300" title="Mention a member"><AtSign className="h-4 w-4" /></button>
                <textarea
                  value={newComment}
                  rows={3}
                  onChange={e => setNewComment(e.target.value)}
                  placeholder="Write a comment… (Enter to send)"
                  className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs font-mona text-white placeholder-white/20 focus:outline-none focus:border-green-500/40 transition-colors"
                  onKeyDown={e => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); handlePostComment() }
                  }}
                />
                <button 
                  onClick={handlePostComment}
                  disabled={isPosting || !newComment.trim()}
                  className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-green-500/20 border border-green-500/30 text-green-400 hover:bg-green-500/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      , document.body)}
    </div>
  )
}
