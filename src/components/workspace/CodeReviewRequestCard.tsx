import React, { useState, useEffect } from 'react'
import { GitPullRequest, CheckCircle2, XCircle, MessageSquare, ExternalLink, ChevronDown, ChevronUp, Clock } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@clerk/nextjs'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

interface CodeReviewRequestCardProps {
  message: any
  currentUserId: string
  members: any[]
  workspaceId: string
}

export function CodeReviewRequestCard({ message, currentUserId, members, workspaceId }: CodeReviewRequestCardProps) {
  const { getToken } = useAuth()
  const [isExpanded, setIsExpanded] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Parse the code review data from message content
  let reviewData: any = null
  try {
    reviewData = JSON.parse(message.decryptedContent || message.content)
  } catch (e) {
    return null
  }

  if (reviewData.type !== 'code_review_request') return null

  const { title, prNumber, branch, githubPrUrl, description, reviewerIds, status: initialStatus, approvalStatus: initialApprovalStatus } = reviewData.payload || {}
  
  // Use state for optimistic updates and real-time syncing
  const [status, setStatus] = useState(initialStatus || 'pending')
  const [approvalStatus, setApprovalStatus] = useState<Record<string, string>>(initialApprovalStatus || {})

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

        // Create an authenticated client to satisfy RLS for both fetch and realtime
        const authSupabase = createSupabaseClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
          {
            global: {
              headers: token ? { Authorization: `Bearer ${token}` } : {}
            }
          }
        )

        if (token) {
          await authSupabase.realtime.setAuth(token)
        }

        // 1. Fetch current status & approval_status directly from the database
        const { data, error } = await authSupabase
          .from('code_review_requests')
          .select('status, approval_status')
          .eq('review_id', reviewData.payload.reviewId)
          .single()
        
        if (!error && data && isSubscribed) {
          const fetched = data as any
          if (fetched.status) setStatus(fetched.status)
          if (fetched.approval_status) setApprovalStatus(fetched.approval_status)
        } else if (error) {
          if (process.env.NODE_ENV === 'development') {
            console.warn('Error fetching latest code review status:', error)
          }
        }

        if (!isSubscribed) return

        // 2. Subscribe to real-time updates for this code review request
        channel = authSupabase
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
        channel.unsubscribe()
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

  const isReviewer = reviewerIds?.includes(currentUserId)
  const myStatus = approvalStatus[currentUserId]

  return (
    <div className="group relative w-full max-w-[280px] sm:max-w-lg md:max-w-xl lg:max-w-2xl bg-[#0A0A0A]/90 backdrop-blur-2xl border border-white/10 rounded-2xl overflow-hidden mt-2 shadow-2xl transition-all duration-500 hover:scale-[1.01] hover:shadow-[0_25px_60px_rgba(0,0,0,0.6)] hover:border-[#625DF5]/40 group/card perspective-1000 animate-in fade-in slide-in-from-bottom-4">
      {/* Dynamic Shine Layer */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-1000 pointer-events-none" />
      
      {/* Glassmorphic Glow */}
      <div className="absolute -inset-[1px] bg-gradient-to-br from-white/10 to-transparent rounded-2xl pointer-events-none opacity-50 group-hover/card:opacity-100 transition-opacity" />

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
          <h3 className="text-[10px] sm:text-xs lg:text-sm font-lexend font-bold text-white truncate leading-snug">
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
                <span className="text-[6px] sm:text-[8px] font-mona font-bold text-white/20 uppercase tracking-[0.2em]">C_SNIPPET</span>
              </div>
              <button 
                onClick={() => setIsExpanded(!isExpanded)}
                className="text-[6px] sm:text-[8px] text-white/30 hover:text-white flex items-center gap-1 transition-all px-1.5 py-0.5 rounded hover:bg-white/5 border border-transparent hover:border-white/5"
              >
                {isExpanded ? (
                  <><ChevronUp className="w-2.5 h-2.5" /> LESS</>
                ) : (
                  <><ChevronDown className="w-2.5 h-2.5" /> MORE</>
                )}
              </button>
            </div>
            <div className={cn(
              "font-mono text-[8px] sm:text-[10px] lg:text-[11px] text-white/60 whitespace-pre-wrap overflow-hidden relative leading-[1.4] sm:leading-[1.6] px-1.5 py-0.5 border-l border-[#625DF5]/20",
              isExpanded ? "" : "min-h-[120px] max-h-[140px] sm:min-h-0 sm:max-h-[100px]"
            )}>
              {description}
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
        
        {isReviewer && status !== 'approved' && (
          <div className="flex items-center gap-1.5 w-auto shrink-0">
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
          </div>
        )}
      </div>
    </div>
  )
}
