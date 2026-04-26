'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Star, Check, Flag, X, Award, AlertTriangle, Loader2 } from 'lucide-react'
import { format } from 'date-fns'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface PendingReview {
  id: string
  user_id: string
  review_text: string
  feedback_text: string | null
  rating: number
  status: string
  created_at: string
  user: {
    full_name: string
    avatar_url: string
    primary_domain: string
  }
}

interface PendingReviewsListProps {
  initialReviews: PendingReview[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Client Moderation List UI
// ─────────────────────────────────────────────────────────────────────────────

export function PendingReviewsList({ initialReviews }: PendingReviewsListProps) {
  const [reviews, setReviews] = useState(initialReviews)
  const [loadingId, setLoadingId] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const router = useRouter()

  if (reviews.length === 0) {
    return (
      <div className="w-full p-12 flex flex-col items-center justify-center border border-white/[0.05] border-dashed rounded-2xl bg-white/[0.01]">
        <Check className="w-12 h-12 text-[#333] mb-4" />
        <p className="font-mona text-[15px] text-[#A0A0A0]">No reviews pending moderation. Inbox zero! 🎉</p>
      </div>
    )
  }

  const handleModerate = async (reviewId: string, action: 'approve' | 'reject' | 'flag' | 'feature') => {
    try {
      setLoadingId(reviewId)
      const adminNote = notes[reviewId]?.trim() || undefined

      // The PATCH API for moderating reviews explicitly supports:
      // action = 'approve' | 'reject' | 'flag' | 'feature'
      const response = await fetch('/api/admin/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          review_id: reviewId,
          action,
          admin_note: adminNote
        })
      })

      if (!response.ok) {
        const err = await response.json()
        alert(`Failed: ${err.error || 'Unknown error'}`)
        setLoadingId(null)
        return
      }

      // Success: Remove it natively from our state without reloading entire page immediately to preserve UX state
      setReviews((prev) => prev.filter((r) => r.id !== reviewId))
      
      // Async revalidation natively to re-compute stats silently
      router.refresh()
    } catch (e) {
      console.error('Moderation error:', e)
      alert('Network error occurred.')
    } finally {
      if (loadingId === reviewId) setLoadingId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {reviews.map((review) => (
        <div 
          key={review.id}
          className="flex flex-col bg-[#111] border border-white/[0.06] rounded-2xl overflow-hidden shadow-2xl relative"
        >
          {loadingId === review.id && (
            <div className="absolute inset-0 z-50 bg-[#0A0A0A]/50 backdrop-blur-sm flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-white animate-spin" />
            </div>
          )}

          {/* Header Row */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-5 border-b border-white/[0.04] bg-white/[0.01]">
            <div className="flex items-center gap-3">
              <img 
                src={review.user.avatar_url || 'https://www.gravatar.com/avatar/000?d=mp&f=y'} 
                alt="Avatar" 
                className="w-10 h-10 rounded-full border border-white/10"
              />
              <div className="flex flex-col">
                <span className="font-lexend font-medium text-[15px] text-white">
                  {review.user.full_name}
                </span>
                <span className="font-mona text-[13px] text-[#A0A0A0]">
                  {review.user.primary_domain || 'Unknown Domain'} • {format(new Date(review.created_at), 'PPP at p')}
                </span>
              </div>
            </div>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`w-4 h-4 ${star <= review.rating ? 'fill-[#F59E0B] text-[#F59E0B]' : 'text-white/10'}`}
                />
              ))}
            </div>
          </div>

          {/* Content Row */}
          <div className="p-5 flex flex-col gap-5">
            {/* Public Review */}
            <div>
              <p className="font-mono text-[11px] text-[#888] uppercase tracking-wide mb-2">Public Review Text</p>
              <div className="p-4 bg-white/[0.02] border border-white/[0.03] rounded-xl font-mona text-[15px] text-[#D0D0D0] italic leading-relaxed">
                "{review.review_text}"
              </div>
            </div>

            {/* Private Feedback */}
            {review.feedback_text ? (
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl relative group">
                <div className="flex items-center gap-2 mb-2 text-amber-500">
                  <AlertTriangle className="w-4 h-4" />
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider">Private Feedback</span>
                </div>
                <p className="font-mona text-[14px] text-amber-100/80 leading-relaxed">
                  {review.feedback_text}
                </p>
              </div>
            ) : (
              <div className="p-3 bg-white/[0.01] border justify-center border-dashed border-white/5 rounded-xl flex items-center gap-2 text-[#666]">
                <span className="font-mona text-[13px]">No private feedback provided.</span>
              </div>
            )}

            {/* Admin Note Input */}
            <div className="flex flex-col gap-2 mt-2">
              <span className="font-mono text-[11px] text-[#888] uppercase tracking-wide">Internal Admin Note (Optional)</span>
              <input 
                type="text"
                placeholder="Log notes about moderation decision..."
                value={notes[review.id] || ''}
                onChange={(e) => setNotes({...notes, [review.id]: e.target.value})}
                className="w-full bg-[#0A0A0A] border border-white/[0.08] rounded-lg px-4 py-2 font-mona text-[14px] text-white placeholder-[#555] focus:outline-none focus:border-[#7B2FFF] transition-colors"
              />
            </div>
          </div>

          {/* Action Footer */}
          <div className="p-4 bg-[#0A0A0A] border-t border-white/[0.04] flex flex-wrap items-center gap-3">
            <button 
              onClick={() => handleModerate(review.id, 'approve')}
              className="flex items-center gap-2 bg-[#22C55E]/10 hover:bg-[#22C55E]/20 border border-[#22C55E]/30 text-[#22C55E] px-4 py-2 rounded-lg font-mona text-[14px] font-medium transition-all"
            >
              <Check className="w-4 h-4" /> Approve
            </button>
            <button 
              onClick={() => handleModerate(review.id, 'feature')}
              className="flex items-center gap-2 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 px-4 py-2 rounded-lg font-mona text-[14px] font-medium transition-all"
            >
              <Award className="w-4 h-4" /> Feature (Home Page)
            </button>
            
            <div className="flex-1" /> {/* Spacer */}

            <button 
              onClick={() => handleModerate(review.id, 'flag')}
              className="flex items-center gap-2 hover:bg-white/[0.05] border border-transparent hover:border-white/10 text-[#888] hover:text-white px-4 py-2 rounded-lg font-mona text-[14px] font-medium transition-all"
            >
              <Flag className="w-4 h-4" /> Flag
            </button>
            <button 
              onClick={() => handleModerate(review.id, 'reject')}
              className="flex items-center gap-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-500 px-4 py-2 rounded-lg font-mona text-[14px] font-medium transition-all"
            >
              <X className="w-4 h-4" /> Reject
            </button>
          </div>

        </div>
      ))}
    </div>
  )
}

