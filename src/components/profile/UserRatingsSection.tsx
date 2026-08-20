'use client'

import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Star, Shield, Activity, Users, Eye, Edit2, StarHalf } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface UserRatingsSectionProps {
  userId: string
  isOwner: boolean
}

type RatingData = {
  averages: {
    communication: number
    reliability: number
    technical_skill: number
    team_work: number
    transparency: number
  }
  myRating: {
    communication: number
    reliability: number
    technical_skill: number
    team_work: number
    transparency: number
  } | null
  total: number
}

const CATEGORIES = [
  { key: 'communication', label: 'Communication', icon: Eye, color: 'text-blue-400', bg: 'bg-blue-500', glow: 'shadow-[0_0_15px_rgba(59,130,246,0.6)]', border: 'border-blue-500/30' },
  { key: 'reliability', label: 'Reliability', icon: Shield, color: 'text-emerald-400', bg: 'bg-emerald-500', glow: 'shadow-[0_0_15px_rgba(16,185,129,0.6)]', border: 'border-emerald-500/30' },
  { key: 'technical_skill', label: 'Technical Skill', icon: Activity, color: 'text-purple-400', bg: 'bg-purple-500', glow: 'shadow-[0_0_15px_rgba(168,85,247,0.6)]', border: 'border-purple-500/30' },
  { key: 'team_work', label: 'Team Work', icon: Users, color: 'text-amber-400', bg: 'bg-amber-500', glow: 'shadow-[0_0_15px_rgba(245,158,11,0.6)]', border: 'border-amber-500/30' },
  { key: 'transparency', label: 'Transparency', icon: Star, color: 'text-rose-400', bg: 'bg-rose-500', glow: 'shadow-[0_0_15px_rgba(244,63,94,0.6)]', border: 'border-rose-500/30' },
]

export default function UserRatingsSection({ userId, isOwner }: UserRatingsSectionProps) {
  const queryClient = useQueryClient()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [ratingInput, setRatingInput] = useState({
    communication: 3,
    reliability: 3,
    technical_skill: 3,
    team_work: 3,
    transparency: 3
  })

  const { data: ratingData, isLoading } = useQuery<RatingData>({
    queryKey: ['user-ratings', userId],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}/ratings`)
      if (!res.ok) throw new Error('Failed to fetch ratings')
      return res.json()
    }
  })

  const submitRatingParams = useMutation({
    mutationFn: async (ratings: typeof ratingInput) => {
      const res = await fetch(`/api/users/${userId}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ratings)
      })
      if (!res.ok) throw new Error('Failed to submit rating')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-ratings', userId] })
      setIsModalOpen(false)
    }
  })

  const openRatingModal = () => {
    if (ratingData?.myRating) {
      setRatingInput({
        communication: ratingData.myRating.communication,
        reliability: ratingData.myRating.reliability,
        technical_skill: ratingData.myRating.technical_skill,
        team_work: ratingData.myRating.team_work,
        transparency: ratingData.myRating.transparency
      })
    } else {
      setRatingInput({
        communication: 5,
        reliability: 5,
        technical_skill: 5,
        team_work: 5,
        transparency: 5
      })
    }
    setIsModalOpen(true)
  }

  const renderStars = (value: number, colorClass: string) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star 
            key={star} 
            className={cn(
              "w-3 h-3 sm:w-3.5 sm:h-3.5",
              value >= star ? cn("fill-current", colorClass) : "text-white/10"
            )} 
          />
        ))}
      </div>
    )
  }

  return (
    <>
      <div className="profile-section-card shiny-3d-card p-6 relative overflow-hidden group max-[400px]:!bg-[#1A2028]">
        {/* Top Shine */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        
        {/* Ambient Glow */}
        <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl pointer-events-none transition-all duration-700" />

        <div className="flex items-center justify-between mb-5 relative z-10">
          <h2 className="text-[14px] font-lexend font-bold text-white tracking-widest uppercase flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)]" />
            Peer Ratings
          </h2>
          {ratingData?.total !== undefined && ratingData.total > 0 && (
            <span className="text-xs font-lexend text-white/50">{ratingData.total} reviews</span>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-4 animate-pulse">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="h-6 bg-white/5 rounded-full w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-1 gap-x-6 gap-y-4 relative z-10">
            {ratingData?.total === 0 ? (
              <p className="col-span-2 md:col-span-1 text-white/40 text-[13px] font-lexend italic text-center py-4 bg-white/[0.02] rounded-xl border border-white/5">
                No ratings yet
              </p>
            ) : (
              CATEGORIES.map((cat) => {
                const avgValue = ratingData?.averages?.[cat.key as keyof typeof ratingInput] || 0
                return (
                  <div key={cat.key} className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex justify-between items-center px-1 shrink-0">
                      <span className={cn("text-[10px] sm:text-[12px] font-lexend font-bold flex items-center gap-1.5 truncate", cat.color)}>
                        <cat.icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                        <span className="truncate">{cat.label}</span>
                      </span>
                      <span className="text-white/80 text-[10px] sm:text-[12px] font-lexend font-bold whitespace-nowrap">
                        {avgValue.toFixed(1)}
                      </span>
                    </div>
                    {/* Progress Bar 4px height on mobile */}
                    <div className="h-1 sm:h-2 w-full bg-[#1b1b20] rounded-full overflow-hidden border border-white/[0.05] shadow-inner relative">
                      <div 
                        className={cn("h-full rounded-full transition-all duration-1000", cat.bg, cat.glow)}
                        style={{ width: `${(avgValue / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}

            {!isOwner && (
              <button
                onClick={openRatingModal}
                className="mt-4 w-full py-3 bg-white/[0.03] border border-white/[0.05] transition-all rounded-xl font-bold font-lexend text-[13px] text-white flex items-center justify-center gap-2"
              >
                <Edit2 className="w-3.5 h-3.5" /> 
                {ratingData?.myRating ? 'Update Rating' : 'Rate Collaborator'}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Rating Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="shiny-3d-card w-full max-w-sm overflow-hidden relative border-white/20 max-[400px]:!bg-[#1A2028]">
            
            <div className="p-6">
              <h3 className="text-white font-bold text-lg mb-1">Evaluate Peer</h3>
              <p className="text-white/40 text-xs mb-6">Your honest feedback builds trust in the DEVOCEAN community.</p>

              <div className="flex flex-col gap-5">
                {CATEGORIES.map((cat) => (
                  <div key={cat.key} className="flex items-center justify-between">
                    <span className={cn("text-[13px] font-lexend font-semibold flex items-center gap-2", cat.color)}>
                      <cat.icon className="w-4 h-4" />
                      {cat.label}
                    </span>
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((val) => (
                        <button
                          key={val}
                          onClick={() => setRatingInput(prev => ({ ...prev, [cat.key]: val }))}
                          className="transition-transform"
                        >
                          <Star 
                            className={cn(
                              "w-5 h-5 transition-colors",
                              ratingInput[cat.key as keyof typeof ratingInput] >= val 
                                ? cn("fill-current", cat.color) 
                                : "text-white/10"
                            )} 
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 mt-8">
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-3 rounded-xl border border-white/10 text-white/70 font-lexend text-[13px] font-bold transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => submitRatingParams.mutate(ratingInput)}
                  disabled={submitRatingParams.isPending}
                  className="flex-1 py-3 rounded-xl bg-purple-600 text-white font-lexend text-[13px] font-bold transition-colors shadow-[0_0_20px_rgba(147,51,234,0.4)] disabled:opacity-50"
                >
                  {submitRatingParams.isPending ? 'Submitting...' : 'Submit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

