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

  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["10deg", "-10deg"])
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-10deg", "10deg"])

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
      <div style={{ transform: "translateZ(50px)", transformStyle: "preserve-3d" }}>
        {children}
      </div>
    </motion.div>
  )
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

  // Prepare marquee reviews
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
        className="group relative w-[350px] p-5 rounded-[2rem] bg-white/40 backdrop-blur-3xl border border-white/60 hover:border-white transition-all duration-700 cursor-pointer shadow-[0_20px_50px_rgba(0,0,0,0.05)]"
      >
        {/* Subtle Inner Glow */}
        <div className="absolute inset-0 bg-gradient-to-br from-white/40 to-transparent pointer-events-none" />
        
        {/* Border Glow Effect */}
        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none">
           <div className="absolute inset-[-1px] rounded-[2.5rem] bg-gradient-to-r from-purple-400/30 via-white/40 to-blue-400/30 blur-md" />
        </div>
        
        <div className="relative z-10 flex flex-col h-full">
          <div className="flex items-center gap-4 mb-6">
            <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-white/40 group-hover:border-white shadow-sm transition-all duration-500 group-hover:scale-105">
              <img 
                src={review.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${review.id}`} 
                alt={review.full_name} 
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-[12px] font-lexend font-medium text-slate-900 truncate tracking-tight">{review.full_name}</h4>
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">{review.primary_profession || 'Verified Expert'}</p>
            </div>
            <div className="flex gap-0.5">
              {[1,2,3,4,5].map((star) => (
                <Star 
                  key={star} 
                  className={cn(
                    "w-3 h-3", 
                    star <= review.rating ? "fill-yellow-500 text-yellow-500" : "text-slate-200"
                  )} 
                />
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-700 leading-relaxed font-lexend font-medium whitespace-normal">
            "{review.review_text}"
          </p>

          <div className="mt-5 pt-4 border-t border-slate-900/5 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              <span className="text-[9px] text-emerald-600 font-bold uppercase tracking-wider">Verified</span>
            </div>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
              {safeFormatDistance(review.created_at)}
            </span>
          </div>
        </div>
      </div>
    </TiltCard>
  )

  return (
    <div className="w-full mt-12">
      <div className="relative flex overflow-hidden mask-fade-edges">
        <div className="flex gap-8 py-10 animate-marquee whitespace-nowrap hover:[animation-play-state:paused]">
          {marqueeReviews.map((review, i) => renderReviewCard(review, i))}
        </div>
        <div className="flex gap-8 py-10 animate-marquee whitespace-nowrap hover:[animation-play-state:paused]" aria-hidden="true">
          {marqueeReviews.map((review, i) => renderReviewCard(review, i + 1000))}
        </div>
      </div>

      {/* Modal matching the same aesthetic */}
      <AnimatePresence>
        {selectedReview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-white/60 backdrop-blur-xl"
            onClick={() => setSelectedReview(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              transition={{ type: "spring", damping: 30, stiffness: 400 }}
              className="relative w-full max-w-xl bg-white/90 backdrop-blur-2xl border border-white rounded-[3rem] p-10 shadow-[0_30px_100px_rgba(0,0,0,0.1)]"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setSelectedReview(null)}
                className="absolute top-6 right-6 w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 transition-colors text-slate-400 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-start gap-6 mb-8">
                <div className="w-16 h-16 rounded-2xl overflow-hidden relative shadow-lg">
                  <img 
                    src={selectedReview.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${selectedReview.id}`} 
                    alt={selectedReview.full_name} 
                    className="w-full h-full object-cover" 
                  />
                </div>
                <div className="flex-1 min-w-0 pr-10">
                  <h3 className="text-2xl font-black text-slate-900 truncate tracking-tight">{selectedReview.full_name}</h3>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-widest mt-1">{selectedReview.primary_profession || 'Verified Expert'}</p>
                  <div className="mt-3 flex gap-1">
                    {[1,2,3,4,5].map((star) => (
                      <Star key={star} className={cn("w-4 h-4", star <= selectedReview.rating ? "fill-yellow-500 text-yellow-500" : "text-slate-200")} />
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[14px] sm:text-[16px] text-slate-700 leading-relaxed font-lexend font-medium">
                "{selectedReview.review_text}"
              </p>

              <div className="mt-10 pt-6 border-t border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-500 font-bold uppercase tracking-widest text-[10px]">
                  <CheckCircle2 className="w-4 h-4" />
                  Verified Reviewer
                </div>
                <span className="text-xs text-slate-400 font-bold uppercase tracking-widest">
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
