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
        className="group relative p-6 rounded-xl bg-white/[0.02] backdrop-blur-xl border border-white/5 hover:border-white/20 transition-all duration-500 shadow-[inset_1px_1px_2px_rgba(255,255,255,0.05),8px_8px_24px_rgba(0,0,0,0.4)] hover:shadow-[inset_1px_1px_4px_rgba(255,255,255,0.1),12px_12px_32px_rgba(0,0,0,0.6)]"
      >
        {/* 3D Glassy Reflection Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 rounded-xl pointer-events-none"></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden border border-white/10 shadow-lg transition-transform duration-500 group-hover:scale-110">
              <Image 
                src={review.reviewer?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${review.reviewer?.id || review.reviewer_id}`} 
                alt={review.reviewer?.full_name || 'Anonymous'} 
                fill 
                className="object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-[13px] font-black text-white truncate tracking-tight">{review.reviewer?.full_name || 'Anonymous User'}</h4>
              <p className="text-[9px] text-gray-500 font-bold uppercase tracking-widest">{domain?.name || 'Developer'}</p>
            </div>
            <div className="flex gap-0.5">
              {[1,2,3,4,5].map((star) => (
                <Star 
                  key={star} 
                  className={cn(
                    "w-2.5 h-2.5", 
                    star <= review.overall_rating ? "fill-yellow-500 text-yellow-500" : "text-white/10"
                  )} 
                />
              ))}
            </div>
          </div>

          <p className="text-[13px] text-gray-400 leading-relaxed font-medium italic mb-4">
            "{review.comment}"
          </p>

          {/* Sub-Ratings Aspect Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4 p-3 rounded-lg bg-white/[0.01] border border-white/[0.03] group-hover:border-white/[0.06] transition-colors">
            {[
              { name: 'Communication', val: review.communication },
              { name: 'Reliability', val: review.reliability },
              { name: 'Technical Skill', val: review.technical_skill },
              { name: 'Teamwork', val: review.teamwork },
              { name: 'Transparency', val: review.transparency }
            ].map((aspect) => (
              <div key={aspect.name} className="flex flex-col gap-0.5">
                <span className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">
                  {aspect.name}
                </span>
                <div className="flex gap-0.5 items-center mt-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star 
                      key={s} 
                      className={cn(
                        "w-2 h-2",
                        s <= (aspect.val || 0) 
                          ? "fill-[#00e5ff] text-[#00e5ff] drop-shadow-[0_0_2px_rgba(0,229,255,0.5)]" 
                          : "text-white/5"
                      )}
                    />
                  ))}
                  <span className="text-[8px] font-bold text-white/40 ml-1 leading-none">
                    {aspect.val || 0}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/5">
            <span className="text-[9px] text-gray-600 font-bold uppercase tracking-wider">
              {safeFormatDistance(review.created_at)}
            </span>
            {isReviewer && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleDelete(review.id)
                }}
                className="text-[9px] text-gray-600 hover:text-red-500 transition-colors uppercase font-black tracking-widest"
              >
                Delete
              </button>
            )}
          </div>
        </div>
      </motion.div>
    )
  }

  return (
    <section className={cn(
      !isCompact && "shiny-3d-card p-8 group relative overflow-hidden"
    )}>
      {!isCompact && (
        <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
      )}
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-[16px] font-bold text-white flex items-center gap-3 tracking-wide">
            <div className="w-4 h-4 rounded-full bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.6)] border border-white/20"></div>
            {isCompact ? "Team reviews" : (profile?.user_role === 'client' ? "Developer Reviews" : "Peer Reviews")}
          </h2>
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10">
             <MessageSquare className="w-3 h-3 text-gray-500" />
             <span className="text-[10px] font-black text-white/50 uppercase tracking-widest">{localReviews.length} Total</span>
          </div>
        </div>

        <div className={cn(
          "grid gap-6",
          isCompact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
        )}>
          {localReviews.map((review) => renderReviewCard(review))}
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

              {/* High-Fidelity Aspect Grid inside Modal */}
              <div className="mb-6 p-4 rounded-xl bg-white/[0.02] border border-white/10">
                <h4 className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-4">Detailed Performance Breakdown</h4>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { name: 'Communication', val: selectedReview.communication },
                    { name: 'Reliability', val: selectedReview.reliability },
                    { name: 'Technical Skill', val: selectedReview.technical_skill },
                    { name: 'Teamwork', val: selectedReview.teamwork },
                    { name: 'Transparency', val: selectedReview.transparency }
                  ].map((aspect) => (
                    <div key={aspect.name} className="flex flex-col gap-1">
                      <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">
                        {aspect.name}
                      </span>
                      <div className="flex gap-0.5 items-center">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star 
                            key={s} 
                            className={cn(
                              "w-3 h-3",
                              s <= (aspect.val || 0) 
                                ? "fill-[#00e5ff] text-[#00e5ff] drop-shadow-[0_0_3px_rgba(0,229,255,0.6)]" 
                                : "text-white/5"
                            )}
                          />
                        ))}
                        <span className="text-[10px] font-black text-white ml-2">
                          {aspect.val || 0}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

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
