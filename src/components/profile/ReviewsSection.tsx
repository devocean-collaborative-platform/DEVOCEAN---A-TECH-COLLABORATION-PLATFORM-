'use client'

import React, { useState, useEffect } from 'react'
import Image from 'next/image'
import { Star, Trash2, Eye, Shield, Activity, Users, Zap, X } from 'lucide-react'
import { getDomainBySlug } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'
import { ProfileImageOverlay } from './ProfileImageOverlay'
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
  reviewer: {
    id: string
    full_name: string
    avatar_url: string | null
    primary_domain: string | null
  }
}

interface ReviewsSectionProps {
  reviews: Review[]
  profile: { overall_rating: number; review_count: number }
  currentUserId: string | undefined
}

function StarRow({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} className={cn('w-2.5 h-2.5 sm:w-3 sm:h-3', s <= value ? 'fill-yellow-400 text-yellow-400' : 'text-gray-700')} />
      ))}
    </div>
  )
}

export default function ReviewsSection({ reviews, profile, currentUserId }: ReviewsSectionProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [localReviews, setLocalReviews] = useState(reviews)
  const [zoomedImage, setZoomedImage] = useState<{ url: string; name: string } | null>(null)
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

  const SUB_RATINGS = [
    { key: 'communication', label: 'Communication', icon: Eye, color: 'text-blue-400', bg: 'bg-blue-400' },
    { key: 'reliability', label: 'Reliability', icon: Shield, color: 'text-emerald-400', bg: 'bg-emerald-400' },
    { key: 'technical_skill', label: 'Technical Skill', icon: Activity, color: 'text-purple-400', bg: 'bg-purple-400' },
    { key: 'teamwork', label: 'Team Lead', icon: Users, color: 'text-amber-400', bg: 'bg-amber-400' },
    { key: 'transparency', label: 'Transparency', icon: Star, color: 'text-rose-400', bg: 'bg-rose-500' },
  ] as const

  const avgRatings = SUB_RATINGS.map(cat => {
    const total = localReviews.reduce((acc, r) => acc + (Number(r[cat.key as keyof Review]) || 0), 0)
    return {
      ...cat,
      value: localReviews.length > 0 ? total / localReviews.length : 0
    }
  })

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

  // To ensure the marquee has enough items to scroll smoothly without a gap,
  // we duplicate the reviews list until it has at least 6 items.
  let marqueeReviews = [...localReviews]
  while (marqueeReviews.length < 6 && marqueeReviews.length > 0) {
    marqueeReviews = [...marqueeReviews, ...localReviews]
  }
  // And duplicate once more for the seamless scroll half-way point
  marqueeReviews = [...marqueeReviews, ...marqueeReviews]

  const renderReviewCard = (review: Review, isMarquee: boolean = false) => {
    const domain = getDomainBySlug(review.reviewer.primary_domain || '')
    const isReviewer = currentUserId === review.reviewer_id

    return (
      <div 
        key={review.id + (isMarquee ? Math.random() : '')} 
        onClick={() => setSelectedReview(review)}
        className={cn(
          "relative p-4 rounded-2xl shiny-3d-card border-none flex flex-col gap-3 transition-all hover:-translate-y-1 cursor-pointer",
          isMarquee ? "w-[280px] shrink-0" : "w-full"
        )}
      >
        <div className="flex items-start gap-3">
          <div 
            onClick={(e) => {
              e.stopPropagation()
              setZoomedImage({ 
                url: review.reviewer.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${review.reviewer.id}`, 
                name: review.reviewer.full_name 
              })
            }}
            className="avatar-glow w-8 h-8 sm:w-10 sm:h-10 shrink-0 shadow-md cursor-pointer group"
          >
            <div className="w-full h-full rounded-full overflow-hidden relative">
              {review.reviewer.avatar_url ? (
                <Image src={review.reviewer.avatar_url} alt={review.reviewer.full_name} fill className="object-cover transition-transform group-hover:scale-110" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-sm font-bold text-white/40 bg-white/5">
                  {review.reviewer.full_name.charAt(0)}
                </div>
              )}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] sm:text-sm font-semibold text-white truncate">{review.reviewer.full_name}</p>
            <p className="text-[10px] sm:text-xs text-gray-500">{domain?.name || 'Developer'}</p>
          </div>
          <StarRow value={review.overall_rating} />
        </div>

        {review.comment && (
          <p className="text-[12px] sm:text-sm text-gray-400 leading-relaxed line-clamp-3">"{review.comment}"</p>
        )}

        <div className="flex items-center justify-between mt-auto">
          <span className="text-[10px] sm:text-xs text-gray-600">
            {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
          </span>
          {isReviewer && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleDelete(review.id)
              }}
              disabled={deletingId === review.id}
              className="text-xs text-gray-600 flex items-center gap-1 transition-colors hover:text-red-400 disabled:opacity-50"
            >
              <Trash2 className="w-3 h-3" />
              {deletingId === review.id ? 'Deleting…' : 'Delete'}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      <section className="shiny-3d-card p-4 sm:p-8 group relative overflow-hidden">
        <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
        
        <div className="relative z-10">
          <h2 className="text-[10px] sm:text-sm font-semibold text-white/50 uppercase tracking-widest mb-6 flex items-center gap-2">
            <span>⭐</span> Collaboration Reviews
            <span className="ml-auto text-xs font-medium px-2 py-0.5 rounded-full bg-white/5 text-white/40 border border-white/5">
              Total Zone
            </span>
          </h2>

          <div className="flex flex-col md:flex-row gap-8">
            {/* Rating Summary (Performance Matrix) */}
            <div className="w-full md:w-80 shrink-0 flex flex-col gap-6">
              <div className="p-5 sm:p-6 rounded-3xl bg-black border border-white/10 shadow-[inset_0_2px_4px_rgba(255,255,255,0.05),0_20px_40px_rgba(0,0,0,0.9)] relative overflow-hidden group">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                
                <h3 className="text-[9.5px] sm:text-[11px] font-lexend font-medium text-white/50 uppercase tracking-widest mb-6 flex items-center gap-2 relative z-10">
                  <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white shadow-[0_0_8px_rgba(255,255,255,0.4)]" />
                  Performance Metrics
                </h3>
                
                <div className="space-y-4 relative z-10">
                  {avgRatings.map((cat) => (
                    <div key={cat.key} className="flex flex-col gap-2 group/metric">
                      <div className="flex justify-between items-center px-0.5">
                        <span className="text-[9px] sm:text-[10px] font-lexend font-medium uppercase tracking-[0.15em] flex items-center gap-2 text-white/70">
                          <cat.icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-white/40" />
                          {cat.label}
                        </span>
                        <span className="text-white text-[10px] sm:text-[11px] font-lexend font-medium">
                          {cat.value.toFixed(1)} <span className="text-white/30">/ 5.0</span>
                        </span>
                      </div>
                      <div className="h-1.5 sm:h-2 w-full bg-white/[0.03] rounded-full overflow-hidden border border-white/[0.05] shadow-inner relative">
                        <div 
                          className="h-full bg-white rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(255,255,255,0.4)]"
                          style={{ width: `${(cat.value / 5) * 100}%` }}
                        />
                        <div className="absolute top-0 left-0 right-0 h-[35%] bg-white/20 pointer-events-none" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Mobile Marquee */}
            <div className="md:hidden w-[calc(100%+2rem)] -ml-4 relative overflow-hidden group/marquee">
              {/* Fade Edges */}
              <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[#0A0A0A] to-transparent z-10 pointer-events-none" />
              <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#0A0A0A] to-transparent z-10 pointer-events-none" />
              
              <div className="flex w-max animate-marquee hover:[animation-play-state:paused] gap-4 px-4 pb-4 pt-1">
                {marqueeReviews.map((review, i) => renderReviewCard(review, true))}
              </div>
            </div>

            {/* Desktop Grid */}
            <div className="hidden md:grid flex-1 grid-cols-1 lg:grid-cols-2 gap-4">
              {localReviews.map((review) => renderReviewCard(review, false))}
            </div>
          </div>

          {localReviews.length >= 2 && (
            <div className="mt-6 pt-4 border-t border-white/5 text-center">
              <p className="text-sm text-gray-400">
                🏅 <span className="font-semibold text-white">{profile.review_count}+ Successful Collaborations</span>
                {' '}— Highly valued for technical excellence and communication on DEVOCEAN.
              </p>
            </div>
          )}
        </div>

        <ProfileImageOverlay 
          isOpen={!!zoomedImage}
          onClose={() => setZoomedImage(null)}
          imageUrl={zoomedImage?.url || ''}
          userName={zoomedImage?.name || ''}
        />
      </section>

      {/* Fullscreen Blurred Modal for Selected Review */}
      <AnimatePresence>
        {selectedReview && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
            onClick={() => setSelectedReview(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative w-full max-w-md bg-[#111111] border border-white/10 rounded-3xl p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button 
                onClick={() => setSelectedReview(null)}
                className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/5 hover:bg-white/10 transition-colors text-white/50 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 rounded-full overflow-hidden relative shadow-md">
                  {selectedReview.reviewer.avatar_url ? (
                    <Image src={selectedReview.reviewer.avatar_url} alt={selectedReview.reviewer.full_name} fill className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-lg font-bold text-white/40 bg-white/5">
                      {selectedReview.reviewer.full_name.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0 pr-8">
                  <h3 className="text-lg font-semibold text-white truncate">{selectedReview.reviewer.full_name}</h3>
                  <p className="text-sm text-gray-500">{getDomainBySlug(selectedReview.reviewer.primary_domain || '')?.name || 'Developer'}</p>
                  <div className="mt-1">
                    <StarRow value={selectedReview.overall_rating} />
                  </div>
                </div>
              </div>

              {selectedReview.comment && (
                <div className="relative">
                  <p className="text-base text-gray-300 leading-relaxed font-mona italic">
                    "{selectedReview.comment}"
                  </p>
                </div>
              )}

              {/* Sub-ratings detail view */}
              <div className="mt-8 grid grid-cols-2 gap-4 pt-6 border-t border-white/5">
                {[
                  { label: 'Communication', val: selectedReview.communication },
                  { label: 'Reliability', val: selectedReview.reliability },
                  { label: 'Technical', val: selectedReview.technical_skill },
                  { label: 'Teamwork', val: selectedReview.teamwork },
                ].map(r => (
                  <div key={r.label} className="flex flex-col">
                    <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium mb-1">{r.label}</span>
                    <div className="flex items-center gap-2">
                      <StarRow value={r.val} />
                      <span className="text-xs text-white/80 font-mono">{r.val}.0</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between mt-8 pt-4 border-t border-white/5">
                <span className="text-xs text-gray-500">
                  {formatDistanceToNow(new Date(selectedReview.created_at), { addSuffix: true })}
                </span>
                {currentUserId === selectedReview.reviewer_id && (
                  <button
                    onClick={() => handleDelete(selectedReview.id)}
                    disabled={deletingId === selectedReview.id}
                    className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 transition-colors disabled:opacity-50 font-medium"
                  >
                    <Trash2 className="w-3 h-3" />
                    {deletingId === selectedReview.id ? 'Deleting…' : 'Delete Review'}
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

