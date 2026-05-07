'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Star, CheckCircle2, X, Quote } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils/cn'

export interface PublicReview {
  id: string
  rating: number
  review_text: string
  is_featured: boolean
  created_at: string
  full_name: string
  avatar_url: string
  primary_domain: string
  primary_profession: string
}

interface TestimonialsListProps {
  reviews: PublicReview[]
}

export function TestimonialsList({ reviews }: TestimonialsListProps) {
  const [selectedReview, setSelectedReview] = useState<PublicReview | null>(null)

  // Lock scroll when modal is open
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

  // Prepare marquee reviews for a seamless infinite loop
  const marqueeReviews = useMemo(() => {
    if (reviews.length === 0) return []
    let list = [...reviews]
    // Ensure we have enough items to fill the screen twice for the animation
    while (list.length < 8) {
      list = [...list, ...reviews]
    }
    return [...list, ...list]
  }, [reviews])

  if (reviews.length === 0) return null

  const renderReviewCard = (review: PublicReview, isMarquee: boolean = false) => (
    <div 
      key={`${review.id}-${isMarquee ? 'm' : 'g'}-${Math.random()}`}
      onClick={() => setSelectedReview(review)}
      className={cn(
        "relative p-5 rounded-[24px] bg-[#0A0A0A] border border-white/5 shadow-[0_4px_12px_rgba(0,0,0,0.4)]",
        "flex flex-col gap-3 transition-all hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(123,47,255,0.15)] hover:border-white/10 cursor-pointer group",
        isMarquee ? "w-[300px] shrink-0" : "w-full"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-white/10 shadow-sm group-hover:border-[#00F5FF]/30 transition-colors">
            <img
              src={review.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${review.id}`}
              alt={review.full_name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-lexend font-bold text-[14px] text-white truncate">
              {review.full_name}
            </span>
            <span className="text-[11px] text-gray-500 font-medium truncate">
              {review.primary_profession || 'Tech Expert'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 bg-[#00F5FF]/10 px-2 py-0.5 rounded-full border border-[#00F5FF]/20 shrink-0">
          <span className="font-lexend font-bold text-[#00F5FF] text-[12px] leading-none">
            {review.rating.toFixed(1)}
          </span>
          <Star className="w-3 h-3 fill-[#00F5FF] text-[#00F5FF]" />
        </div>
      </div>

      <p className="text-[13px] font-lexend text-gray-400 leading-[1.6] line-clamp-3 italic">
        "{review.review_text}"
      </p>

      <div className="mt-auto pt-3 border-t border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
          <span className="text-[10px] text-[#22C55E] uppercase tracking-wider font-bold">Verified</span>
        </div>
        <span className="text-[10px] text-gray-500">
          {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
        </span>
      </div>
    </div>
  )

  return (
    <div className="w-full mt-12 relative">
      {/* Marquee View - Always horizontal and slow */}
      <div className="w-[calc(100%+4rem)] -ml-8 overflow-hidden group/marquee py-4 relative">
        {/* Fade Edges for premium feel */}
        <div className="absolute left-0 top-0 bottom-0 w-20 bg-gradient-to-r from-[#111111] via-[#111111]/80 to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-20 bg-gradient-to-l from-[#111111] via-[#111111]/80 to-transparent z-10 pointer-events-none" />
        
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused] gap-6 px-8">
          {marqueeReviews.map((review, idx) => (
            <React.Fragment key={`${review.id}-${idx}`}>
              {renderReviewCard(review, true)}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Fullscreen Blurred Modal */}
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
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative w-full max-w-lg bg-[#0A0A0A] border border-white/10 rounded-[32px] p-8 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setSelectedReview(null)}
                className="absolute top-6 right-6 w-10 h-10 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 transition-colors text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-start gap-5 mb-8">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#00F5FF]/20 shadow-lg shrink-0">
                  <img
                    src={selectedReview.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedReview.id}`}
                    alt={selectedReview.full_name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 pr-10">
                  <h3 className="text-xl font-bold text-white mb-1">{selectedReview.full_name}</h3>
                  <p className="text-sm text-gray-500 font-medium">
                    {selectedReview.primary_profession || 'Verified Member'} • {selectedReview.primary_domain || 'Tech Specialist'}
                  </p>
                  <div className="mt-3 flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star 
                        key={s} 
                        className={cn(
                          "w-4 h-4",
                          s <= selectedReview.rating ? "fill-[#00F5FF] text-[#00F5FF]" : "text-white/10 fill-white/5"
                        )} 
                      />
                    ))}
                    <span className="ml-2 text-sm font-bold text-white">{selectedReview.rating.toFixed(1)}</span>
                  </div>
                </div>
              </div>

              <div className="relative">
                <Quote className="absolute -top-4 -left-2 w-12 h-12 text-[#00F5FF]/10 -z-10" />
                <p className="text-lg text-gray-300 leading-relaxed font-lexend italic relative z-10">
                  "{selectedReview.review_text}"
                </p>
              </div>

              <div className="mt-10 pt-6 border-t border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#22C55E]">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-xs font-bold uppercase tracking-wider">Verified DEVOCEAN User</span>
                </div>
                <span className="text-sm text-gray-500">
                  {formatDistanceToNow(new Date(selectedReview.created_at), { addSuffix: true })}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

