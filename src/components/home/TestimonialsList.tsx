'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { Star, CheckCircle2, X } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion'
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

// Custom Tilt Component for 3D Effect
function TiltCard({ children, className }: { children: React.ReactNode, className?: string }) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)

  const mouseXSpring = useSpring(x)
  const mouseYSpring = useSpring(y)

  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["5deg", "-5deg"])
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-5deg", "5deg"])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const width = rect.width
    const height = rect.height
    const mouseX = e.clientX - rect.left
    const mouseY = e.clientY - rect.top
    const xPct = mouseX / width - 0.5
    const yPct = mouseY / height - 0.5
    x.set(xPct)
    y.set(yPct)
  }

  const handleMouseLeave = () => {
    x.set(0)
    y.set(0)
  }

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      className={cn("relative transition-all duration-200", className)}
    >
      <div style={{ transform: "translateZ(20px)", transformStyle: "preserve-3d" }}>
        {children}
      </div>
    </motion.div>
  )
}

export function TestimonialsList({ reviews }: TestimonialsListProps) {
  const [selectedReview, setSelectedReview] = useState<PublicReview | null>(null)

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

  const marqueeReviews = useMemo(() => {
    if (reviews.length === 0) return []
    let list = [...reviews]
    while (list.length < 12) {
      list = [...list, ...reviews]
    }
    return [...list, ...list]
  }, [reviews])

  if (reviews.length === 0) return null

  const safeFormatDistance = (dateString?: string) => {
    if (!dateString) return 'Recently'
    const d = new Date(dateString)
    return isNaN(d.getTime()) ? 'Recently' : formatDistanceToNow(d, { addSuffix: true })
  }

  const renderReviewCard = (review: PublicReview, i: number) => (
    <TiltCard key={`${review.id}-${i}`} className="shrink-0">
      <div 
        onClick={() => setSelectedReview(review)}
        className="group relative w-full sm:w-[380px] max-w-[380px] mx-auto p-6 rounded-md bg-white border border-zinc-200 hover:border-green-500/30 transition-all duration-500 cursor-pointer shadow-sm hover:shadow-xl hover:shadow-green-500/10"
      >
        <div className="relative z-10 flex flex-col h-full">
          <div className="flex items-center gap-4 mb-4">
            <div className="relative w-12 h-12 rounded-full overflow-hidden border border-zinc-200 shadow-sm">
              <img 
                src={review.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${review.id}`} 
                alt={review.full_name} 
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-[14px] font-lexend font-bold text-black truncate tracking-tight">{review.full_name}</h4>
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-0.5">{review.primary_profession || 'Verified Member'}</p>
            </div>
            <div className="flex gap-0.5">
              {[1,2,3,4,5].map((star) => (
                <Star 
                  key={star} 
                  className={cn(
                    "w-3.5 h-3.5", 
                    star <= review.rating ? "fill-yellow-400 text-yellow-400" : "text-zinc-200"
                  )} 
                />
              ))}
            </div>
          </div>

          <p className="text-[11px] text-zinc-700 leading-relaxed font-fredoka italic whitespace-normal">
            "{review.review_text}"
          </p>

          <div className="mt-4 pt-4 border-t border-zinc-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              <span className="text-[10px] text-green-600 font-bold uppercase tracking-wider">Verified Identity</span>
            </div>
            <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">
              {safeFormatDistance(review.created_at)}
            </span>
          </div>
        </div>
      </div>
    </TiltCard>
  )

  return (
    <div className="w-full mt-12">
      <div className="relative flex flex-col sm:flex-row overflow-hidden h-[600px] sm:h-auto">
        <div className="flex flex-col sm:flex-row gap-8 py-10 animate-marquee-vertical sm:animate-marquee sm:whitespace-nowrap hover:[animation-play-state:paused]">
          {marqueeReviews.map((review, i) => renderReviewCard(review, i))}
        </div>
        <div className="flex flex-col sm:flex-row gap-8 py-10 animate-marquee-vertical sm:animate-marquee sm:whitespace-nowrap hover:[animation-play-state:paused]" aria-hidden="true">
          {marqueeReviews.map((review, i) => renderReviewCard(review, i + 1000))}
        </div>
        
        {/* Gradients to fade edges (Vertical for mobile, Horizontal for desktop) */}
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#0B0B10] to-transparent z-10 pointer-events-none sm:hidden" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0B0B10] to-transparent z-10 pointer-events-none sm:hidden" />
        
        <div className="hidden sm:block absolute inset-y-0 left-0 w-40 bg-gradient-to-r from-[#0B0B10] to-transparent z-10 pointer-events-none" />
        <div className="hidden sm:block absolute inset-y-0 right-0 w-40 bg-gradient-to-l from-[#0B0B10] to-transparent z-10 pointer-events-none" />
      </div>

      <AnimatePresence>
        {selectedReview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#0B0B10]/80 backdrop-blur-md"
            onClick={() => setSelectedReview(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              transition={{ type: "spring", damping: 30, stiffness: 400 }}
              className="relative w-full max-w-xl bg-white border border-zinc-200 rounded-md p-10 shadow-2xl shadow-black/20"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setSelectedReview(null)}
                className="absolute top-6 right-6 w-10 h-10 flex items-center justify-center rounded-full bg-zinc-100 hover:bg-zinc-200 transition-colors text-zinc-500 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-start gap-6 mb-8">
                <div className="w-16 h-16 rounded-full overflow-hidden relative shadow-sm border border-zinc-200">
                  <img 
                    src={selectedReview.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedReview.id}`} 
                    alt={selectedReview.full_name} 
                    className="w-full h-full object-cover" 
                  />
                </div>
                <div className="flex-1 min-w-0 pr-12">
                  <h3 className="text-2xl font-lexend font-black text-black truncate tracking-tight">{selectedReview.full_name}</h3>
                  <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1">{selectedReview.primary_profession || 'Verified Expert'}</p>
                  <div className="mt-3 flex gap-1">
                    {[1,2,3,4,5].map((star) => (
                      <Star key={star} className={cn("w-4 h-4", star <= selectedReview.rating ? "fill-yellow-400 text-yellow-400" : "text-zinc-200")} />
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[13px] text-zinc-700 leading-relaxed font-fredoka italic whitespace-normal">
                "{selectedReview.review_text}"
              </p>

              <div className="mt-8 pt-6 border-t border-zinc-100 flex items-center justify-between">
                <div className="flex items-center gap-2 text-green-600 font-lexend font-bold uppercase tracking-widest text-[11px]">
                  <CheckCircle2 className="w-4 h-4" />
                  Verified Identity
                </div>
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">
                  {safeFormatDistance(selectedReview.created_at)}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
