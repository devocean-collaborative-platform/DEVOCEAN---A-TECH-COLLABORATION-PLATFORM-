'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import { Star, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { motion, useMotionValue, useSpring } from 'framer-motion'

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
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(0)

  // Double the reviews for basic looping (since there's no auto-drift, simple duplication is enough for wrap-around feel)
  const extendedReviews = useMemo(() => {
    if (reviews.length === 0) return []
    return [...reviews, ...reviews]
  }, [reviews])

  const x = useMotionValue(0)
  const springX = useSpring(x, { stiffness: 350, damping: 35 })

  // Measure container for precise pagination
  useEffect(() => {
    if (!containerRef.current) return
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width)
      }
    })
    resizeObserver.observe(containerRef.current)
    return () => resizeObserver.disconnect()
  }, [])

  const paginate = (direction: 'left' | 'right') => {
    if (reviews.length === 0 || !containerWidth) return

    // Calculate card width based on showing 4 cards on desktop
    const cardsToShow = window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 3 : 1
    const gap = 16 // reduced gap
    const cardWidth = (containerWidth - (gap * (cardsToShow - 1))) / cardsToShow
    const shift = cardWidth + gap
    const fullSetWidth = reviews.length * shift
    
    let nextX = x.get() + (direction === 'left' ? shift : -shift)

    // Basic wrap-around logic
    if (nextX > 0) nextX = -fullSetWidth + shift
    if (nextX <= -fullSetWidth) nextX = 0

    x.set(nextX)
  }

  if (reviews.length === 0) return null

  return (
    <div className="w-full flex flex-col font-lexend mt-8 bg-transparent relative group/carousel h-[260px]">
      
      {/* Navigation Arrows - Permanent and central focus */}
      <div className="absolute top-1/2 -left-10 -translate-y-1/2 z-20 flex opacity-70 hover:opacity-100 transition-opacity">
        <button
          onClick={() => paginate('left')}
          className="w-10 h-10 rounded-full bg-white border border-black/10 flex items-center justify-center text-black shadow-md hover:bg-black hover:text-white transition-all active:scale-95"
          aria-label="Previous review"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
      </div>

      <div className="absolute top-1/2 -right-10 -translate-y-1/2 z-20 flex opacity-70 hover:opacity-100 transition-opacity">
        <button
          onClick={() => paginate('right')}
          className="w-10 h-10 rounded-full bg-white border border-black/10 flex items-center justify-center text-black shadow-md hover:bg-black hover:text-white transition-all active:scale-95"
          aria-label="Next review"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>

      {/* Track Container */}
      <div 
        ref={containerRef}
        className="relative w-full overflow-hidden h-full"
      >
        <motion.div 
          style={{ x: springX }}
          className="flex gap-4 absolute left-0 top-0 h-full py-2"
        >
          {extendedReviews.map((review, idx) => (
            <div 
              key={`${review.id}-${idx}`} 
              className="flex-shrink-0 w-full sm:w-[calc(33.33%-10.6px)] lg:w-[calc(25%-12px)] bg-white border border-black/[0.04] p-5 rounded-[20px] shadow-[0_4px_12px_rgba(0,0,0,0.01)] h-full flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <img
                      src={review.avatar_url || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y'}
                      alt={review.full_name}
                      className="w-9 h-9 rounded-full object-cover border border-black/[0.05]"
                    />
                    <div className="flex flex-col">
                      <span className="font-lexend font-bold text-[14px] text-gray-900 leading-tight">
                        {review.full_name}
                      </span>
                      <span className="font-normal text-gray-400 text-[10px] mt-0.5">
                        {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 bg-gray-50 px-2 py-0.5 rounded-full border border-black/[0.02]">
                    <span className="font-lexend font-bold text-gray-900 text-[12px] leading-none">
                      {review.rating.toFixed(1)}
                    </span>
                    <Star className="w-3 h-3 fill-[#00F5FF] text-[#00F5FF]" />
                  </div>
                </div>

                <p className="text-[13px] font-lexend text-gray-600 leading-[1.6] line-clamp-3">
                  {review.review_text}
                </p>
              </div>

              <div className="mt-3 pt-3 border-t border-black/[0.02] flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />
                <span className="text-[10px] text-[#22C55E] uppercase tracking-wider font-bold">Verified</span>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  )
}
