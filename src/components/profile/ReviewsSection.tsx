'use client'

import React, { useState, useEffect } from 'react'
import Image from 'next/image'
import { Star, Trash2, X, MessageSquare } from 'lucide-react'
import { getDomainBySlug } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'

interface Review {
  id: string
  overall_rating: number
  communication: number
  reliability: number
  technical_skill: number
  teamwork: number
  transparency: number
  comment: string | null
  created_at: string
  reviewer_id: string
  reviewer?: {
    id: string
    full_name: string
    avatar_url: string | null
    primary_domain: string | null
  }
}

interface ReviewsSectionProps {
  reviews: Review[]
  profile: { overall_rating: number; review_count: number; user_role: string; full_name: string }
  currentUserId: string | undefined
  isCompact?: boolean
}

export default function ReviewsSection({ reviews, profile, currentUserId, isCompact = false }: ReviewsSectionProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [localReviews, setLocalReviews] = useState(reviews)
  const [selectedReview, setSelectedReview] = useState<Review | null>(null)

  useEffect(() => {
    if (selectedReview) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [selectedReview])

  if (localReviews.length === 0) return null

  const safeFormatDistance = (dateString?: string) => {
    if (!dateString) return 'Recently'
    const d = new Date(dateString)
    return isNaN(d.getTime()) ? 'Recently' : formatDistanceToNow(d, { addSuffix: true })
  }


  const handleDelete = async (reviewId: string) => {
    setDeletingId(reviewId)
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      setLocalReviews((prev) => prev.filter((r) => r.id !== reviewId))
      if (selectedReview?.id === reviewId) setSelectedReview(null)
      toast.success('Review deleted')
    } catch {
      toast.error('Failed to delete review')
    } finally {
      setDeletingId(null)
    }
  }

  const renderReviewCard = (review: Review) => {
    const domain = getDomainBySlug(review.reviewer?.primary_domain || '')
    const isReviewer = currentUserId === review.reviewer_id

    return (
      <motion.div 
        key={review.id}
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="group relative py-6 border-b border-white/5 last:border-0 hover:bg-white/[0.01] transition-colors"
      >
        <div className="relative z-10 flex flex-col sm:flex-row gap-5">
           <div className="flex-shrink-0">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/10 shadow-lg">
                <Image 
                  src={review.reviewer?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${review.reviewer?.id || review.reviewer_id}`} 
                  alt={review.reviewer?.full_name || 'Anonymous'} 
                  fill 
                  className="object-cover"
                />
              </div>
           </div>
           
           <div className="flex-1 min-w-0">
             <div className="flex items-start justify-between mb-2">
                <div>
                   <h4 className="text-[14px] font-black text-white tracking-tight">{review.reviewer?.full_name || 'Anonymous User'}</h4>
                   <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{domain?.name || 'Developer'}</p>
                </div>
                <div className="flex items-center gap-3">
                   <div className="flex gap-0.5">
                     {[1,2,3,4,5].map((star) => (
                       <Star 
                         key={star} 
                         className={cn(
                           "w-3 h-3", 
                           star <= review.overall_rating ? "fill-yellow-500 text-yellow-500" : "text-white/10"
                         )} 
                       />
                     ))}
                   </div>
                   <span className="text-[10px] text-gray-600 font-bold uppercase tracking-wider hidden sm:block">
                     {safeFormatDistance(review.created_at)}
                   </span>
                </div>
             </div>
             
             <p className="text-[14px] text-gray-300 leading-relaxed font-medium mb-3">
               {review.comment}
             </p>
             
             <div className="flex items-center justify-between sm:hidden">
                <span className="text-[10px] text-gray-600 font-bold uppercase tracking-wider">
                  {safeFormatDistance(review.created_at)}
                </span>
                {isReviewer && (
                   <button
                     onClick={(e) => {
                       e.stopPropagation()
                       handleDelete(review.id)
                     }}
                     className="text-[10px] text-gray-600 hover:text-red-500 transition-colors uppercase font-black tracking-widest"
                   >
                     Delete
                   </button>
                 )}
             </div>
             
             {isReviewer && (
                <div className="hidden sm:flex justify-end mt-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(review.id)
                    }}
                    className="text-[10px] text-gray-600 hover:text-red-500 transition-colors uppercase font-black tracking-widest"
                  >
                    Delete
                  </button>
                </div>
             )}
           </div>
        </div>
      </motion.div>
    )
  }

  return (
    <section className={cn(
      !isCompact && "profile-section-card shiny-3d-card p-8 group relative overflow-hidden font-['Manrope'] max-[400px]:!bg-[#1A2028]"
    )}>
      {!isCompact && (
        <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
      )}
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8">
          <div className="flex flex-wrap items-center gap-4">
             <h2 className="text-[16px] font-bold text-white flex items-center gap-3 tracking-wide">
               <div className="w-4 h-4 rounded-full bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.6)] border border-white/20"></div>
               {isCompact ? "Team reviews" : (profile?.user_role === 'client' ? "Client Reviews" : "Peer Reviews")}
             </h2>
             {profile?.overall_rating > 0 && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-yellow-500/10 border border-yellow-500/20">
                   <Star className="w-3.5 h-3.5 fill-yellow-500 text-yellow-500" />
                   <span className="text-[11px] font-black text-yellow-500 tracking-wide">{Number(profile.overall_rating).toFixed(1)} Average</span>
                </div>
             )}
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10">
             <MessageSquare className="w-3 h-3 text-gray-500" />
             <span className="text-[10px] font-black text-white/50 uppercase tracking-widest">{localReviews.length} Total</span>
          </div>
        </div>

        <div className="flex flex-col">
          {localReviews.slice(0, 10).map((review) => renderReviewCard(review))}
        </div>
      </div>

      <AnimatePresence>
        {selectedReview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
            onClick={() => setSelectedReview(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#111113] border border-white/10 rounded-2xl p-10 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setSelectedReview(null)}
                className="absolute top-6 right-6 w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 transition-colors text-gray-400"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-5 mb-8">
                <div className="w-16 h-16 rounded-2xl overflow-hidden relative border border-white/10">
                  <Image 
                    src={selectedReview.reviewer?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedReview.reviewer?.id || selectedReview.reviewer_id}`} 
                    alt={selectedReview.reviewer?.full_name || 'Anonymous'} 
                    fill 
                    className="object-cover" 
                  />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white tracking-tight">{selectedReview.reviewer?.full_name || 'Anonymous User'}</h3>
                  <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mt-1">{getDomainBySlug(selectedReview.reviewer?.primary_domain || '')?.name || 'Developer'}</p>
                  <div className="mt-3 flex gap-1">
                    {[1,2,3,4,5].map((star) => (
                      <Star key={star} className={cn("w-3.5 h-3.5", star <= selectedReview.overall_rating ? "fill-yellow-500 text-yellow-500" : "text-white/10")} />
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[16px] text-gray-300 leading-relaxed italic font-medium mb-8">
                "{selectedReview.comment}"
              </p>

              {/* High-Fidelity Aspect Grid inside Modal Removed */}

              <div className="mt-10 pt-6 border-t border-white/5 flex items-center justify-between">
                <span className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">
                  {safeFormatDistance(selectedReview.created_at)}
                </span>
                {currentUserId === selectedReview.reviewer_id && (
                  <button
                    onClick={() => handleDelete(selectedReview.id)}
                    className="text-[10px] text-red-500 font-black uppercase tracking-widest"
                  >
                    Remove Review
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
