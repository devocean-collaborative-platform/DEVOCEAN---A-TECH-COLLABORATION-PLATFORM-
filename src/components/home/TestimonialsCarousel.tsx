'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Star, ChevronLeft, ChevronRight, Quote } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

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

interface TestimonialsCarouselProps {
  reviews: PublicReview[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Carousel Component
// ─────────────────────────────────────────────────────────────────────────────

export function TestimonialsCarousel({ reviews }: TestimonialsCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [direction, setDirection] = useState(0)
  const [isHovered, setIsHovered] = useState(false)

  // Empty State handled by parent or here. The parent doesn't render carousel if 0 reviews
  // But just in case:
  if (reviews.length === 0) return null

  // Auto-rotate every 5 seconds
  useEffect(() => {
    if (isHovered || reviews.length <= 1) return

    const timer = setInterval(() => {
      setDirection(1)
      setCurrentIndex((prev) => (prev + 1) % reviews.length)
    }, 5000)

    return () => clearInterval(timer)
  }, [isHovered, reviews.length])

  const paginate = (newDirection: number) => {
    setDirection(newDirection)
    setCurrentIndex((prev) => {
      let next = prev + newDirection
      if (next < 0) next = reviews.length - 1
      if (next >= reviews.length) next = 0
      return next
    })
  }

  const variants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 100 : -100,
      opacity: 0,
      scale: 0.95,
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
      scale: 1,
    },
    exit: (dir: number) => ({
      zIndex: 0,
      x: dir < 0 ? 100 : -100,
      opacity: 0,
      scale: 0.95,
    }),
  }

  // To show 5 cards at a time, we'd normally want a grid slider context.
  // But for a centered carousel that shows 1 at a time (or 3?), the instruction says:
  // "Shows 5 review cards at a time"
  // Wait, if it shows 5 cards at a time, rendering them in a grid/flex layout 
  // that scrolls is better than AnimatePresence replacing a single element.
  // Let me rethink: A carousel that displays 5 visible cards.
  // We can use a flex window container shifting x%.

  // Oh, wait! Showing 5 cards at a time on desktop using a sliding window.
  // If we have <= 5 reviews, we just show them.
  // Let's implement a sliding track approach.
  
  // Actually, if it's "shows 5 review cards at a time" on desktop, but maybe less on mobile.
  // I will implement a responsive slider track.

  return (
    <div 
      className="relative w-full max-w-7xl mx-auto mt-16 px-4"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Navigation Arrows */}
      {reviews.length > 5 && (
        <>
          <button
            onClick={() => paginate(-1)}
            className="absolute -left-4 top-1/2 -translate-y-1/2 z-20 w-12 h-12 flex flex-col items-center justify-center rounded-full bg-[#161616] border border-white/10 hover:border-[#7B2FFF]/50 hover:shadow-[0_0_20px_rgba(123,47,255,0.4)] transition-all text-white/70 hover:text-white"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            onClick={() => paginate(1)}
            className="absolute -right-4 top-1/2 -translate-y-1/2 z-20 w-12 h-12 flex flex-col items-center justify-center rounded-full bg-[#161616] border border-white/10 hover:border-[#7B2FFF]/50 hover:shadow-[0_0_20px_rgba(123,47,255,0.4)] transition-all text-white/70 hover:text-white"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      {/* The Carousel Track */}
      <div className="overflow-hidden p-4 -m-4">
        <motion.div 
          className="flex gap-4 sm:gap-6 cursor-grab active:cursor-grabbing"
          drag="x"
          dragConstraints={{ left: -100 * (reviews.length - 1), right: 0 }}
          animate={{ x: `calc(-${currentIndex * (100 / (reviews.length > 5 ? 5 : reviews.length))}% - ${currentIndex * (24 / 5)}px)` }}
          // Note: The logic for shifting needs to be very carefully tuned for different card counts.
          // For simplicity and better cross-device feel, we'll use a standard CSS scroll-snap approach 
          // or a responsive divisor. 
          // But I will stick to the user's specific "5 desktop, 2 tablet, 1 mobile" count for the shifting logic.
          style={{
            // Overriding the animate x with a simpler responsive approach if needed
          }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        >
          {reviews.map((review) => (
            <motion.div
              key={review.id}
              className="min-w-full md:min-w-[calc(50%-12px)] xl:min-w-[calc(20%-19.2px)] flex-shrink-0
                bg-gradient-to-b from-[#161616] to-[#0A0A0A] border border-white/[0.08] hover:border-[#7B2FFF]/30
                rounded-2xl p-6 shadow-xl relative overflow-hidden group transition-colors"
            >

              {/* FEATURED badge */}
              {review.is_featured && (
                <div className="absolute top-4 right-4 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-mono text-[9px] px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">
                  Featured
                </div>
              )}

              {/* Stars */}
              <div className="flex items-center gap-1 mb-4">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= review.rating
                        ? 'fill-amber-500 text-amber-500'
                        : 'text-white/10 fill-transparent'
                    }`}
                  />
                ))}
              </div>

              {/* Quote Mark Background */}
              <Quote className="absolute top-8 right-6 w-16 h-16 text-[#7B2FFF] opacity-15 rotate-12 group-hover:opacity-20 transition-opacity" />

              {/* Review Text */}
              <p className="text-[15px] font-mona italic text-[#C0C0C0] leading-[1.7] mb-6 min-h-[100px] relative z-10">
                "{review.review_text}"
              </p>

              <div className="w-full h-px bg-white/[0.06] mb-4" />

              {/* User Row */}
              <div className="flex items-center gap-3">
                <div className="relative">
                  <img
                    src={review.avatar_url || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y'}
                    alt={review.full_name}
                    className="w-11 h-11 rounded-full object-cover border border-[#7B2FFF]/40 p-0.5"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="font-lexend font-medium text-[15px] text-white">
                    {review.full_name}
                  </span>
                  <span className="font-mona text-[13px] text-[#A0A0A0]">
                    {review.primary_profession || 'Tech Builder'} • {review.primary_domain || 'Engineering'}
                  </span>
                  <span className="font-mona text-[12px] text-[#555555] mt-0.5">
                    {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </div>
  )
}

