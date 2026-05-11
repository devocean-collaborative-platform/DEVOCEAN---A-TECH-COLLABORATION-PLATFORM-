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
  isManual?: boolean
  role?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function PlatformReviewPopup({
  isOpen,
  sessionRecordId,
  onClose,
  hasReviewedBefore,
  isManual = false,
  role = 'client',
}: PlatformReviewPopupProps) {
  const [rating, setRating] = useState(0)
  const [hoveredRating, setHoveredRating] = useState(0)
  const [reviewText, setReviewText] = useState('')
  const [feedbackText, setFeedbackText] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)
  
  // Give user time to orient before popup appears, unless manual
  const [isReadyToShow, setIsReadyToShow] = useState(isManual)

  useEffect(() => {
    if (isOpen) {
      if (isManual) {
        setIsReadyToShow(true)
      } else {
        const timer = setTimeout(() => setIsReadyToShow(true), 1500)
        return () => clearTimeout(timer)
      }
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

  return (
    <AnimatePresence>
      {isOpen && isReadyToShow && (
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
          />

          {/* Modal Window */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="relative z-10 w-full max-w-[480px] sm:rounded-[12px] rounded-t-[12px] overflow-hidden
              bg-[linear-gradient(145deg,#161616,#0A0A0A,#111111)]
              border-t sm:border border-[#7B2FFF]/35 shadow-[0_24px_64px_rgba(0,0,0,0.95)]
              max-h-[80vh] sm:max-h-none flex flex-col"
          >
            {/* Close Button */}
            {!isSuccess && (
              <button
                onClick={handleDismiss}
                className="absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors z-20"
                aria-label="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="p-3 sm:p-5 overflow-y-auto custom-scrollbar">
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
                    <h2 className="text-[18px] sm:text-[22px] font-lexend font-bold text-white mb-2">
                      Thank you! 🎉
                    </h2>
                    <p className="text-[11px] sm:text-[13px] font-mona text-[#A0A0A0] leading-relaxed max-w-[280px]">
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
                    className="flex flex-col gap-3"
                  >
                    {/* Header */}
                    <div className="flex items-center gap-4 relative pb-2 border-b border-white/[0.04]">
                      <div className="w-10 h-10 rounded-full bg-[#7B2FFF]/20 border border-[#7B2FFF]/30 flex items-center justify-center shrink-0">
                        <Star className="w-5 h-5 text-[#7B2FFF] fill-current" />
                      </div>
                      <div className="flex-1 text-left">
                        <h2 className="text-[14px] sm:text-[18px] font-lexend font-bold text-white leading-tight">
                          Experience as a <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent uppercase text-[0.85em] tracking-wider">{role}</span>?
                        </h2>
                        <p className="text-[10px] sm:text-[11px] font-mona text-[#A0A0A0]">
                          {hasReviewedBefore ? "share an updated thought!" : 'Your feedback helps us build a better DEVOCEAN'}
                        </p>
                      </div>
                    </div>

                    {/* Rating */}
                    <div className="space-y-1.5 sm:space-y-3">
                      <label className="text-[11px] sm:text-[13px] font-mona font-medium text-[#A0A0A0]">
                        Rate DEVOCEAN *
                      </label>
                      <div className="flex justify-between items-center bg-black/20 rounded-xl p-2 sm:p-4 border border-white/[0.04]">
                        <div className="flex gap-1 sm:gap-2 relative">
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
                                  className={`w-6 h-6 sm:w-8 sm:h-8 transition-all duration-200 ${
                                    isFilled
                                      ? 'fill-[#F59E0B] text-[#F59E0B] drop-shadow-[0_0_8px_rgba(245,158,11,0.5)] scale-110'
                                      : 'text-[#555555] opacity-50'
                                  }`}
                                />
                              </button>
                            )
                          })}
                        </div>
                        <div className="text-[10px] sm:text-[12px] font-mono font-medium text-[#F59E0B] bg-[#F59E0B]/10 px-2 py-0.5 rounded-md border border-[#F59E0B]/20">
                          {rating > 0 ? rating : '-'}
                        </div>
                      </div>
                    </div>

                    {/* Review Text */}
                    <div className="space-y-1 sm:space-y-2">
                      <label className="flex justify-between items-end">
                        <span className="text-[11px] sm:text-[13px] font-mona font-medium text-[#A0A0A0]">
                          Your Review *
                        </span>
                        <span className={`text-[9px] sm:text-[11px] font-mono ${counterColor} transition-colors`}>
                          {reviewLength}/500
                        </span>
                      </label>
                      <div className="relative group">
                        <textarea
                          value={reviewText}
                          onChange={(e) => setReviewText(e.target.value)}
                          maxLength={500}
                          placeholder="What do you love?"
                          className="w-full min-h-[60px] sm:min-h-[100px] bg-[#0A0A0A] border border-white/10 rounded-xl px-3 py-2 
                            text-[12px] sm:text-[14px] font-mona text-white/90 placeholder:text-white/20
                            focus:outline-none focus:border-[#7B2FFF]/50 focus:bg-[#0E0E0E]
                            transition-all resize-none shadow-inner"
                        />
                      </div>
                    </div>

                    {/* Feedback (Private) */}
                    <div className="space-y-1 sm:space-y-2">
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[11px] sm:text-[13px] font-mona font-medium text-[#A0A0A0] flex items-center gap-1.5">
                          <MessageSquare className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          Suggestions (optional)
                        </span>
                      </label>
                      <textarea
                        value={feedbackText}
                        onChange={(e) => setFeedbackText(e.target.value)}
                        maxLength={1000}
                        placeholder="Anything to improve?"
                        className="w-full min-h-[50px] sm:min-h-[80px] bg-[#0A0A0A] border border-white/10 rounded-xl px-3 py-2 
                          text-[11px] sm:text-[13px] font-mona text-white/80 placeholder:text-white/20
                          focus:outline-none focus:border-[#7B2FFF]/40 focus:bg-[#0E0E0E]
                          transition-all resize-none shadow-inner"
                      />
                    </div>

                    {/* Privacy Note */}
                    <div className="bg-[#7B2FFF]/5 border border-[#7B2FFF]/15 rounded-lg p-2 sm:p-3 text-center">
                      <p className="text-[10px] sm:text-[11px] leading-relaxed font-lexend text-[#A0A0A0]">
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
                    <div className="flex items-center justify-between gap-4 pt-1 sm:pt-2">
                      <button
                        onClick={handleDismiss}
                        className="text-[12px] sm:text-[13px] font-mona font-medium text-[#555555] hover:text-[#A0A0A0] transition-colors py-2 px-3"
                      >
                        Skip for now
                      </button>

                      <button
                        onClick={handleSubmit}
                        disabled={rating === 0 || reviewLength < 10 || isSubmitting}
                        className="relative min-w-[120px] sm:min-w-[140px] h-9 sm:h-10 flex items-center justify-center gap-2 rounded-lg 
                          bg-gradient-to-b from-[#7B2FFF] to-[#591BCC] border border-[#9A5CFF]/30
                          text-white font-lexend font-medium text-[13px] sm:text-[14px]
                          hover:shadow-[0_0_20px_rgba(123,47,255,0.5)] transition-all duration-300
                          disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:shadow-none
                          group overflow-hidden"
                      >
                        {/* Inner shine */}
                        <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/10 to-white/0 -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
                        
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-spin" />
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
      )}
    </AnimatePresence>
  )
}


