'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import { Star, Trash2, Eye, Shield, Activity, Users, Zap } from 'lucide-react'
import { getDomainBySlug } from '@/constants/domains'
import { cn } from '@/lib/utils/cn'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'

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
        <Star key={s} className={cn('w-3 h-3', s <= value ? 'fill-yellow-400 text-yellow-400' : 'text-gray-700')} />
      ))}
    </div>
  )
}

export default function ReviewsSection({ reviews, profile, currentUserId }: ReviewsSectionProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [localReviews, setLocalReviews] = useState(reviews)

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
      toast.success('Review deleted')
    } catch {
      toast.error('Failed to delete review')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="shiny-3d-card p-5 sm:p-8 group relative overflow-hidden">
      {/* Subtle top-left light source reflection */}
      <div className="absolute inset-0 block pointer-events-none bg-[linear-gradient(135deg,rgba(255,255,255,0.05)_0%,rgba(255,255,255,0)_40%)] z-0 mix-blend-overlay"></div>
      
      <div className="relative z-10">
      <h2 className="text-sm font-semibold text-white/50 uppercase tracking-widest mb-6 flex items-center gap-2">
        <span>⭐</span> Collaboration Reviews
        <span className="ml-auto text-xs font-medium px-2 py-0.5 rounded-full bg-white/5 text-white/40 border border-white/5">
          Total Zone
        </span>
      </h2>

        <div className="flex flex-col md:flex-row gap-8">
          {/* Rating Summary (Performance Matrix) */}
          <div className="w-full md:w-80 shrink-0 flex flex-col gap-6">
            <div className="p-5 sm:p-6 rounded-3xl bg-black border border-white/10 shadow-[inset_0_2px_4px_rgba(255,255,255,0.05),0_20px_40px_rgba(0,0,0,0.9)] relative overflow-hidden group">
              {/* Shine highlight atop the card */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              
              <h3 className="text-[11px] font-lexend font-medium text-white/50 uppercase tracking-widest mb-6 flex items-center gap-2 relative z-10">
                <Zap className="w-3.5 h-3.5 text-white shadow-[0_0_8px_rgba(255,255,255,0.4)]" />
                Performance Metrics
              </h3>
              
              <div className="space-y-4 relative z-10">
                {avgRatings.map((cat) => (
                  <div key={cat.key} className="flex flex-col gap-2 group/metric">
                    <div className="flex justify-between items-center px-0.5">
                      <span className="text-[10px] font-lexend font-medium uppercase tracking-[0.15em] flex items-center gap-2 text-white/70">
                        <cat.icon className="w-3.5 h-3.5 text-white/40" />
                        {cat.label}
                      </span>
                      <span className="text-white text-[11px] font-lexend font-medium">
                        {cat.value.toFixed(1)} <span className="text-white/30">/ 5.0</span>
                      </span>
                    </div>
                    {/* 3D Shiny White Rating Bar */}
                    <div className="h-1.5 sm:h-2 w-full bg-white/[0.03] rounded-full overflow-hidden border border-white/[0.05] shadow-inner relative">
                      <div 
                        className="h-full bg-white rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(255,255,255,0.4)]"
                        style={{ width: `${(cat.value / 5) * 100}%` }}
                      />
                      {/* Shine effect atop the bar */}
                      <div className="absolute top-0 left-0 right-0 h-[35%] bg-white/20 pointer-events-none" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Review Cards */}
          {/* Review Cards */}
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
          {localReviews.map((review) => {
            const domain = getDomainBySlug(review.reviewer.primary_domain || '')
            const accent = domain?.accentColor || '#8B5CF6'
            const isReviewer = currentUserId === review.reviewer_id

            return (
              <div key={review.id} className="relative p-4 rounded-2xl shiny-3d-card border-none flex flex-col gap-3 transition-all hover:translate-y-[-2px]">
                {/* Reviewer */}
                <div className="flex items-start gap-3">
                  <div className="avatar-glow w-10 h-10 shrink-0 shadow-md">
                    <div className="w-full h-full rounded-full overflow-hidden relative">
                      {review.reviewer.avatar_url ? (
                        <Image src={review.reviewer.avatar_url} alt={review.reviewer.full_name} fill className="object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-sm font-bold text-white/40">
                          {review.reviewer.full_name.charAt(0)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{review.reviewer.full_name}</p>
                    <p className="text-xs text-gray-500">{domain?.name || 'Developer'}</p>
                  </div>
                  <StarRow value={review.overall_rating} />
                </div>

                {review.comment && (
                  <p className="text-[13px] sm:text-sm text-gray-400 leading-[1.7] sm:leading-relaxed line-clamp-3">"{review.comment}"</p>
                )}

                <div className="flex items-center justify-between mt-auto">
                  <span className="text-xs text-gray-600">
                    {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
                  </span>
                  {/* Delete — only reviewer can delete, never the profile owner */}
                  {isReviewer && (
                    <button
                      onClick={() => handleDelete(review.id)}
                      disabled={deletingId === review.id}
                      className="text-xs text-gray-600 flex items-center gap-1 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      {deletingId === review.id ? 'Deleting…' : 'Delete'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        </div>

      {localReviews.length >= 2 && (
        <div className="mt-6 pt-4 border-t border-white/5 text-center">
          <p className="text-sm text-gray-400">
            🏅 <span className="font-semibold text-white">{profile.review_count}+ Successful Collaborations</span>
            {' '}— Highly valued for technical excellence and communication on Nebula.
          </p>
        </div>
      )}
      </div>
    </section>
  )
}
