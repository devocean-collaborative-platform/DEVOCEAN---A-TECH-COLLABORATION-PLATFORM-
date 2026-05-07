'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Star, X, Check, Loader2, MessageSquare } from 'lucide-react'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface PlatformReviewPopupProps {
  isOpen: boolean
  sessionRecordId: string
  onClose: () => void
  hasReviewedBefore: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function PlatformReviewPopup({
  isOpen,
  sessionRecordId,
  onClose,
  hasReviewedBefore,
}: PlatformReviewPopupProps) {
  const [rating, setRating] = useState(0)
  const [hoveredRating, setHoveredRating] = useState(0)
  const [reviewText, setReviewText] = useState('')
  const [feedbackText, setFeedbackText] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  
  // Give user time to orient before popup appears
  const [isReadyToShow, setIsReadyToShow] = useState(false)

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => setIsReadyToShow(true), 1500)
      return () => clearTimeout(timer)
    } else {
      setIsReadyToShow(false)
      // reset state on close
      setTimeout(() => {
        setRating(0)
        setHoveredRating(0)
        setReviewText('')
        setFeedbackText('')
        setError(null)
        setIsSuccess(false)
      }, 500)
    }
  }, [isOpen])

  // Handle auto-close on success
  useEffect(() => {
    if (isSuccess) {
      const timer = setTimeout(() => {
        onClose()
      }, 2000)
      return () => clearTimeout(timer)
    }
  }, [isSuccess, onClose])

  const handleDismiss = async () => {
    if (!sessionRecordId) return onClose()

    try {
      await fetch('/api/review-session/dismiss', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_record_id: sessionRecordId }),
      })
    } catch {
      // Ignore errors for dismissal
    }
    onClose()
  }

  const handleSubmit = async () => {
    if (rating === 0 || reviewText.length < 10) return

    setIsSubmitting(true)
    setError(null)

    try {
      const res = await fetch('/api/review-session/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_record_id: sessionRecordId,
          review_text: reviewText.trim(),
          feedback_text: feedbackText.trim() || undefined,
          rating,
        }),
      })

      let data: { error?: string; success?: boolean; review_id?: string } = {}
      try {
        data = await res.json()
      } catch {
        // JSON parse failed — response body was not JSON
      }

      if (res.status === 409) {
        // Already submitted this session — treat as success and close
        setIsSuccess(true)
        return
      }

      if (res.status === 429) {
        // Already reviewed today — close with friendly message
        setError('You have already sent a review today. Come back tomorrow! 👋')
        return
      }

      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.')
        return
      }

      setIsSuccess(true)
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Calculate length colors
  const reviewLength = reviewText.length
  let counterColor = 'text-white/30'
  if (reviewLength >= 450 && reviewLength < 490) counterColor = 'text-amber-500'
  if (reviewLength >= 490) counterColor = 'text-rose-500'

  if (!isOpen || !isReadyToShow) return null

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-0"
        role="dialog"
        aria-modal="true"
        aria-label="Platform Setup Review"
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="absolute inset-0 bg-black/70 backdrop-blur-[8px]"
          // Don't close on click so they don't accidentally lose their review
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="relative z-10 w-full max-w-[480px] rounded-[16px] overflow-hidden
            bg-[linear-gradient(145deg,#161616,#0A0A0A,#111111)]
            border border-[#7B2FFF]/35 shadow-[0_32px_80px_rgba(0,0,0,0.95)]"
        >
          {/* Close Button */}
          {!isSuccess && (
            <button
              onClick={handleDismiss}
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors z-20"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="p-8">
            <AnimatePresence mode="wait">
              {isSuccess ? (
                /* ── THANK YOU STATE ─────────────────────────────────────── */
                <motion.div
                  key="success"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="flex flex-col items-center justify-center text-center py-6 min-h-[350px]"
                >
                  <div className="w-14 h-14 rounded-full bg-[#10B981]/20 border border-[#10B981]/30 flex items-center justify-center mb-6">
                    <Check className="w-7 h-7 text-[#10B981]" />
                  </div>
                  <h2 className="text-[24px] font-lexend font-bold text-white mb-3">
                    Thank you! 🎉
                  </h2>
                  <p className="text-[14px] font-mona text-[#A0A0A0] leading-relaxed max-w-sm">
                    Your review has been submitted for approval. Approved reviews
                    appear on our homepage.
                  </p>
                  <button
                    onClick={onClose}
                    className="mt-8 px-6 py-2.5 rounded-lg font-lexend font-medium text-[14px] text-white
                      bg-gradient-to-b from-[#7B2FFF] to-[#591BCC] border border-[#9A5CFF]/30 shadow-[0_0_15px_rgba(123,47,255,0.4)]
                      hover:shadow-[0_0_25px_rgba(123,47,255,0.6)] transition-all"
                  >
                    Close
                  </button>
                </motion.div>
              ) : (
                /* ── FORM STATE ──────────────────────────────────────────── */
                <motion.div
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col gap-6"
                >
                  {/* Header */}
                  <div className="flex flex-col items-center text-center gap-3 relative pb-2 border-b border-white/[0.04]">
                    <div className="w-12 h-12 rounded-full bg-[#7B2FFF]/20 border border-[#7B2FFF]/30 flex items-center justify-center mb-1">
                      <Star className="w-6 h-6 text-[#7B2FFF] fill-current" />
                    </div>
                    <h2 className="text-[22px] font-lexend font-bold text-white leading-tight">
                      How&apos;s Your Experience?
                    </h2>
                    <p className="text-[13px] font-mona text-[#A0A0A0]">
                      {hasReviewedBefore
                        ? "You've reviewed before — share an updated thought!"
                        : 'Your feedback helps us build a better DEVOCEAN'}
                    </p>
                  </div>

                  {/* Rating */}
                  <div className="space-y-3">
                    <label className="text-[13px] font-mona font-medium text-[#A0A0A0]">
                      Rate DEVOCEAN *
                    </label>
                    <div className="flex justify-between items-center bg-black/20 rounded-xl p-4 border border-white/[0.04]">
                      <div className="flex gap-2 relative">
                        {[1, 2, 3, 4, 5].map((star) => {
                          const isFilled = star <= (hoveredRating || rating)
                          return (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRating(star)}
                              onMouseEnter={() => setHoveredRating(star)}
                              onMouseLeave={() => setHoveredRating(0)}
                              className="focus:outline-none transition-transform duration-200 hover:scale-110"
                            >
                              <Star
                                className={`w-8 h-8 transition-all duration-200 ${
                                  isFilled
                                    ? 'fill-[#F59E0B] text-[#F59E0B] drop-shadow-[0_0_8px_rgba(245,158,11,0.5)] scale-110'
                                    : 'text-[#555555] opacity-50'
                                }`}
                              />
                            </button>
                          )
                        })}
                      </div>
                      <div className="text-[12px] font-mono font-medium text-[#F59E0B] bg-[#F59E0B]/10 px-3 py-1 rounded-md border border-[#F59E0B]/20">
                        {rating > 0 ? rating : '-'} / 5
                      </div>
                    </div>
                  </div>

                  {/* Review Text */}
                  <div className="space-y-2">
                    <label className="flex justify-between items-end">
                      <span className="text-[13px] font-mona font-medium text-[#A0A0A0]">
                        Your Review *
                      </span>
                      <span className={`text-[11px] font-mono ${counterColor} transition-colors`}>
                        {reviewLength} / 500
                      </span>
                    </label>
                    <div className="relative group">
                      <textarea
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        maxLength={500}
                        placeholder="What do you love about DEVOCEAN? What works well for you?"
                        className="w-full min-h-[100px] bg-[#0A0A0A] border border-white/10 rounded-xl px-4 py-3 
                          text-[14px] font-mona text-white/90 placeholder:text-white/20
                          focus:outline-none focus:border-[#7B2FFF]/50 focus:bg-[#0E0E0E]
                          transition-all resize-none shadow-inner"
                      />
                    </div>
                  </div>

                  {/* Feedback (Private) */}
                  <div className="space-y-2">
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[13px] font-mona font-medium text-[#A0A0A0] flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" />
                        Suggestions for Improvement (optional)
                      </span>
                      <span className="text-[11px] font-lexend italic text-[#7B2FFF]">
                        Private — only our team sees this
                      </span>
                    </label>
                    <textarea
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      maxLength={1000}
                      placeholder="Any features you'd like to see? Anything that could work better?"
                      className="w-full min-h-[80px] bg-[#0A0A0A] border border-white/10 rounded-xl px-4 py-3 
                        text-[13px] font-mona text-white/80 placeholder:text-white/20
                        focus:outline-none focus:border-[#7B2FFF]/40 focus:bg-[#0E0E0E]
                        transition-all resize-none shadow-inner"
                    />
                  </div>

                  {/* Privacy Note */}
                  <div className="bg-[#7B2FFF]/5 border border-[#7B2FFF]/15 rounded-lg p-3 text-center">
                    <p className="text-[11px] leading-relaxed font-lexend text-[#A0A0A0]">
                      🔒 Your rating and review may appear on our homepage once approved. 
                      Your personal feedback is never shared.
                    </p>
                  </div>

                  {error && (
                    <div className="text-[12px] font-mona text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md p-2 text-center animate-in fade-in slide-in-from-top-1">
                      {error}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center justify-between gap-4 pt-2">
                    <button
                      onClick={handleDismiss}
                      className="text-[13px] font-mona font-medium text-[#555555] hover:text-[#A0A0A0] transition-colors py-2 px-3"
                    >
                      Skip for now
                    </button>

                    <button
                      onClick={handleSubmit}
                      disabled={rating === 0 || reviewLength < 10 || isSubmitting}
                      className="relative min-w-[140px] h-10 flex items-center justify-center gap-2 rounded-lg 
                        bg-gradient-to-b from-[#7B2FFF] to-[#591BCC] border border-[#9A5CFF]/30
                        text-white font-lexend font-medium text-[14px]
                        hover:shadow-[0_0_20px_rgba(123,47,255,0.5)] transition-all duration-300
                        disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none
                        group overflow-hidden"
                    >
                      {/* Inner shine */}
                      <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/10 to-white/0 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
                      
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="opacity-90">Submitting...</span>
                        </>
                      ) : (
                        'Submit Review'
                      )}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}


