import React, { useState } from 'react'
import { GitPullRequest, CheckCircle2, XCircle, MessageSquare, ExternalLink, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface CodeReviewRequestCardProps {
  message: any
  currentUserId: string
  members: any[]
  workspaceId: string
}

export function CodeReviewRequestCard({ message, currentUserId, members, workspaceId }: CodeReviewRequestCardProps) {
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
  
  // Use state for optimistic updates
  const [status, setStatus] = useState(initialStatus || 'pending')
  const [approvalStatus, setApprovalStatus] = useState<Record<string, string>>(initialApprovalStatus || {})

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
      console.error(err)
      // Revert on error
      setApprovalStatus(initialApprovalStatus || {})
    } finally {
      setIsSubmitting(false)
    }
  }

  const isReviewer = reviewerIds?.includes(currentUserId)
  const myStatus = approvalStatus[currentUserId]

  return (
    <div className="group relative w-full max-w-2xl bg-[#0A0A0A]/90 backdrop-blur-2xl border border-white/10 rounded-2xl overflow-hidden mt-2 shadow-2xl transition-all duration-500 hover:scale-[1.01] hover:shadow-[0_25px_60px_rgba(0,0,0,0.6)] hover:border-[#625DF5]/40 group/card perspective-1000 animate-in fade-in slide-in-from-bottom-4">
      {/* Dynamic Shine Layer */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 via-transparent to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-1000 pointer-events-none" />
      
      {/* Glassmorphic Glow */}
      <div className="absolute -inset-[1px] bg-gradient-to-br from-white/10 to-transparent rounded-2xl pointer-events-none opacity-50 group-hover/card:opacity-100 transition-opacity" />

      {/* Header */}
      <div className="relative p-3 sm:p-4 border-b border-white/5 bg-white/[0.03] flex items-start gap-3 sm:gap-4">
        <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[#625DF5]/20 to-[#625DF5]/5 flex items-center justify-center flex-shrink-0 border border-[#625DF5]/30 shadow-[0_0_20px_rgba(98,93,245,0.15)] ring-1 ring-white/10">
          <GitPullRequest className="w-4 h-4 sm:w-6 sm:h-6 text-[#625DF5]" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span className="text-[7px] sm:text-[9px] font-mona font-bold text-[#625DF5] uppercase tracking-[0.25em] bg-[#625DF5]/10 px-2 py-0.5 rounded-full border border-[#625DF5]/20">
              PR_REVIEW
            </span>
            {status === 'approved' && (
              <span className="text-[7px] sm:text-[9px] font-mona font-bold text-green-400 uppercase tracking-widest bg-green-400/10 px-2 py-0.5 rounded-full border border-green-400/20 flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5" /> STABLE
              </span>
            )}
            {status === 'changes_requested' && (
              <span className="text-[7px] sm:text-[9px] font-mona font-bold text-red-400 uppercase tracking-widest bg-red-400/10 px-2 py-0.5 rounded-full border border-red-400/20 flex items-center gap-1">
                <XCircle className="w-2.5 h-2.5" /> REVISE
              </span>
            )}
          </div>
          <h3 className="text-[10px] sm:text-xs lg:text-sm font-lexend font-bold text-white truncate leading-snug">
            {prNumber ? <span className="text-white/40 mr-1.5">#{prNumber}</span> : ''}{title || 'Code Review'}
          </h3>
          {branch && (
            <div className="flex items-center gap-2 mt-1">
              <div className="text-[8px] sm:text-[10px] font-mono text-white/30 bg-white/[0.03] px-1.5 py-0.5 rounded border border-white/5 flex items-center gap-1">
                <span className="w-1 h-1 rounded-full bg-[#625DF5]" /> {branch}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modern Code Preview */}
      {description && (
        <div className="relative border-b border-white/5 bg-black/40 group/preview">
          <div className="p-3 sm:p-4">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-500/30" />
                  <div className="w-1.5 h-1.5 rounded-full bg-yellow-500/30" />
                  <div className="w-1.5 h-1.5 rounded-full bg-green-500/30" />
                </div>
                <span className="text-[7px] sm:text-[9px] font-mona font-bold text-white/20 uppercase tracking-[0.2em]">C_SNIPPET</span>
              </div>
              <button 
                onClick={() => setIsExpanded(!isExpanded)}
                className="text-[7px] sm:text-[9px] text-white/30 hover:text-white flex items-center gap-1.5 transition-all px-2 py-1 rounded-md hover:bg-white/5 border border-transparent hover:border-white/5"
              >
                {isExpanded ? (
                  <><ChevronUp className="w-3 h-3" /> LESS</>
                ) : (
                  <><ChevronDown className="w-3 h-3" /> MORE</>
                )}
              </button>
            </div>
            <div className={cn(
              "font-mono text-[9px] sm:text-[10px] lg:text-[11px] text-white/60 whitespace-pre-wrap overflow-hidden relative leading-[1.6] px-2 py-1 border-l-2 border-[#625DF5]/20",
              isExpanded ? "" : "max-h-[60px] sm:max-h-[100px]"
            )}>
              {description}
              {!isExpanded && (
                <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[#0A0A0A] to-transparent pointer-events-none" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reviewers Matrix */}
      <div className="px-3 sm:px-4 py-3 border-b border-white/5 bg-white/[0.01]">
        <div className="flex flex-wrap gap-2">
          {reviewerIds?.map((rId: string) => {
            const member = members.find(m => m?.users?.id === rId)
            const rStatus = approvalStatus[rId] || 'pending'
            return (
              <div key={rId} className={cn(
                "group/rev flex items-center gap-1.5 sm:gap-2 bg-white/[0.03] rounded-xl pl-1 pr-2 sm:pr-3 py-1 border border-white/5 transition-all hover:bg-white/[0.06] hover:border-[#625DF5]/20 hover:scale-105",
                rStatus === 'approved' && "border-green-500/30 bg-green-500/5",
                rStatus === 'changes_requested' && "border-red-500/30 bg-red-500/5"
              )}>
                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-lg bg-white/10 overflow-hidden ring-1 ring-white/10 shadow-lg">
                  {member?.users?.avatar_url ? (
                    <img src={member.users.avatar_url} className="w-full h-full object-cover transition-transform group-hover/rev:scale-110" alt="" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[7px] sm:text-[9px] font-bold text-white/40">
                      {member?.users.full_name?.charAt(0) || '?'}
                    </div>
                  )}
                </div>
                <div className="flex flex-col">
                  <span className="text-[8px] sm:text-[10px] font-lexend font-medium text-white/70 leading-none mb-0.5">{member?.users.full_name?.split(' ')[0]}</span>
                  <div className="flex items-center gap-1">
                    {rStatus === 'approved' && <span className="text-[6px] sm:text-[8px] font-mona font-bold text-green-400/60 uppercase">APPROVED</span>}
                    {rStatus === 'changes_requested' && <span className="text-[6px] sm:text-[8px] font-mona font-bold text-red-400/60 uppercase">CHANGES</span>}
                    {rStatus === 'pending' && <span className="text-[6px] sm:text-[8px] font-mona font-bold text-white/20 uppercase">PENDING</span>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Integrated Action Bar */}
      <div className="p-2.5 sm:p-4 bg-gradient-to-t from-white/[0.02] to-transparent backdrop-blur-xl flex flex-col sm:flex-row items-center justify-between gap-4">
        <a 
          href={githubPrUrl || '#'} 
          target={githubPrUrl ? "_blank" : undefined}
          rel={githubPrUrl ? "noopener noreferrer" : undefined}
          className={cn(
            "flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl text-[7px] sm:text-[9px] font-mona font-bold transition-all border shadow-2xl relative group/github",
            githubPrUrl 
              ? "text-white/40 hover:text-[#625DF5] hover:bg-[#625DF5]/10 border-white/5 hover:border-[#625DF5]/30" 
              : "text-white/10 pointer-events-none border-transparent"
          )}
        >
          <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5 group-hover/github:rotate-12 transition-transform" />
          <span className="tracking-[0.1em]">GITHUB_SOURCE</span>
        </a>
        
        {isReviewer && status !== 'approved' && (
          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <button 
              onClick={() => handleAction('request_changes')}
              disabled={isSubmitting || myStatus === 'changes_requested'}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-[7px] sm:text-[9px] font-mona font-bold text-red-400/80 hover:text-red-400 hover:bg-red-400/10 transition-all border border-red-400/20 hover:border-red-400/40 disabled:opacity-50 active:scale-95 uppercase tracking-widest"
            >
              <XCircle className="w-3.5 h-3.5" />
              REVISE
            </button>
            <button 
              onClick={() => handleAction('approve')}
              disabled={isSubmitting || myStatus === 'approved'}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-[7px] sm:text-[9px] font-mona font-bold text-white bg-gradient-to-br from-[#625DF5] to-[#4F46E5] hover:from-[#706CF6] hover:to-[#5A52E7] transition-all shadow-[0_8px_30px_rgba(98,93,245,0.3)] disabled:opacity-50 ring-1 ring-white/10 active:scale-95 uppercase tracking-widest"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              APPROVE
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
