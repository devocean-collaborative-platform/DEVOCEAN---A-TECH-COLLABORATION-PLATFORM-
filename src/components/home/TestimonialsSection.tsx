import React from 'react'
import { createClient } from '@/lib/supabase/server'
import { TestimonialsList, PublicReview } from './TestimonialsList'
import { Star, Lock, UserPlus } from 'lucide-react'
import { auth } from '@clerk/nextjs/server'
import Link from 'next/link'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface PlatformReviewStats {
  total_reviews: number
  approved_reviews: number
  average_rating: number
  five_star_count: number
  four_star_count: number
  three_star_count: number
  two_star_count: number
  one_star_count: number
}

// ─────────────────────────────────────────────────────────────────────────────
// Server Component
// ─────────────────────────────────────────────────────────────────────────────

export async function TestimonialsSection() {
  const { userId } = await auth()
  const supabase = await createClient()

  // ── AUTH CHECK ─────────────────────────────────────────────────────────────
  if (!userId) {
    return (
      <section className="relative w-full bg-[#0A0A0A] pt-16 pb-20 px-[24px] sm:px-[32px] overflow-hidden border-t border-white/5">
        <div className="max-w-4xl mx-auto flex flex-col items-center relative z-10">
          <div className="w-full flex flex-col items-center justify-center py-20 text-center bg-[#111111] border border-[#7B2FFF]/20 rounded-[32px] shadow-[0_0_50px_rgba(123,47,255,0.1)] relative overflow-hidden group">
            {/* Background elements */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#7B2FFF]/50 to-transparent" />
            <div className="absolute -top-24 -right-24 w-64 h-64 bg-[#7B2FFF]/10 rounded-full blur-[80px]" />
            
            <div className="w-20 h-20 bg-[#7B2FFF]/20 border border-[#7B2FFF]/30 rounded-full flex items-center justify-center mb-8 relative z-10 shadow-[0_0_20px_rgba(123,47,255,0.3)] group-hover:scale-110 transition-transform duration-500">
              <Lock className="w-9 h-9 text-[#7B2FFF]" />
            </div>

            <h2 className="text-white font-lexend font-bold text-[28px] sm:text-[36px] mb-4 tracking-tight leading-tight relative z-10">
              YOU ARE <span className="text-[#7B2FFF]">WELCOME</span>
            </h2>
            
            <p className="text-gray-300 font-mona text-[16px] sm:text-[18px] mb-10 max-w-lg leading-relaxed relative z-10 px-4">
              To see reviews, I appreciate if you <span className="text-white font-bold underline decoration-[#7B2FFF]/50">login / register</span> first.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 relative z-10">
              <Link 
                href="/sign-in"
                className="px-8 py-3.5 rounded-xl bg-[#7B2FFF] text-white font-lexend font-bold text-[15px] hover:bg-[#6A25E0] transition-all hover:shadow-[0_0_25px_rgba(123,47,255,0.4)] flex items-center gap-2"
              >
                Login to Continue
              </Link>
              <Link 
                href="/sign-up"
                className="px-8 py-3.5 rounded-xl bg-white/5 border border-white/10 text-white font-lexend font-bold text-[15px] hover:bg-white/10 transition-all flex items-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                Register Now
              </Link>
            </div>
          </div>
        </div>
      </section>
    )
  }

  // ── FETCH USER ROLE ────────────────────────────────────────────────────────
  const { data: profile } = await supabase
    .from('users')
    .select('user_role')
    .eq('clerk_id', userId)
    .single()

  const role = profile?.user_role || 'client'

  // ── FETCH REVIEWS BY ROLE ──────────────────────────────────────────────────
  const reviewsRes = await supabase
    .from('public_platform_reviews' as any)
    .select('*')
    .eq('user_role', role)
    .limit(50)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })

  const reviews = (reviewsRes.data || []) as any[] as PublicReview[]

  // Dynamic calculation for real-time accuracy
  const totalApproved = reviews.length
  const averageRating = totalApproved > 0 
    ? reviews.reduce((acc, r) => acc + r.rating, 0) / totalApproved 
    : 0
  
  const avgRatingDisplay = averageRating.toFixed(1)

  const distribution = [5, 4, 3, 2, 1].map(star => {
    const count = reviews.filter(r => Math.floor(r.rating) === star).length
    const percent = totalApproved > 0 ? (count / totalApproved) * 100 : 0
    return { label: star.toString(), count, percent }
  })

  const sectionHeading = role === 'developer' 
    ? "WHAT USER SAY ABOUT DEVOCEAN" 
    : "WHAT OTHER CLIENT SAYS ABOUT DEVOCEAN"

  return (
    <section className="relative w-full bg-[#0A0A0A] pt-16 pb-20 px-[24px] sm:px-[32px] overflow-hidden border-t border-white/5">
      
      <div className="max-w-6xl mx-auto flex flex-col items-center relative z-10">
        
        {reviews.length === 0 ? (
          /* ── EMPTY STATE ───────────────────────────────────────────────── */
          <div className="flex flex-col items-center justify-center py-20 text-center bg-[#111111] border border-white/10 rounded-3xl w-full max-w-4xl shadow-2xl">
            <div className="w-20 h-20 bg-[#7B2FFF]/10 border border-[#7B2FFF]/20 rounded-full flex items-center justify-center mb-6">
              <Star className="w-10 h-10 text-[#7B2FFF] opacity-80" />
            </div>
            <h3 className="text-white font-lexend text-[24px] mb-2 font-medium">
              Be the first to review DEVOCEAN
            </h3>
            <p className="text-gray-400 font-mona text-[15px]">
              Reviews appear after verification
            </p>
          </div>
        ) : (
          /* ── REVIEWS COMPONENT ───────────────────────────────────────────── */
          <div className="w-full flex flex-col items-center">
            
            {/* Heading */}
            <h2 className="text-white font-lexend font-bold text-[24px] sm:text-[30px] text-center mb-10 tracking-tight uppercase max-w-2xl">
              {sectionHeading.split(' ').map((word, i) => (
                <span key={i} className={word === 'DEVOCEAN' ? 'text-[#00F5FF] drop-shadow-[0_0_15px_rgba(0,245,255,0.4)]' : ''}>
                  {word}{' '}
                </span>
              ))}
            </h2>

            {/* Stats Dashboard */}
            <div className="w-full border border-white/10 rounded-[32px] px-6 py-8 sm:px-10 sm:py-10 bg-[#111111] shadow-2xl mb-0 relative overflow-hidden">
              {/* Optional background glow */}
              <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#7B2FFF]/5 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/3 pointer-events-none" />

              <h3 className="text-white font-lexend font-bold text-[20px] sm:text-[24px] mb-8 tracking-tight relative z-10">
                Overall Rating
              </h3>

              <div className="flex flex-col lg:flex-row items-stretch justify-start lg:justify-between gap-8 lg:gap-16 w-full relative z-10">
                
                {/* Overall Average */}
                <div className="flex flex-col text-left justify-center flex-shrink-0">
                  <div className="flex items-center mb-1">
                    <span className="text-white font-lexend font-bold text-[64px] sm:text-[80px] leading-none drop-shadow-[0_0_20px_rgba(255,255,255,0.1)]">
                      {avgRatingDisplay}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-1.5 mb-3 mt-2">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const isFilled = star <= Math.round(averageRating)
                      return (
                        <Star
                          key={star}
                          className={`w-6 h-6 sm:w-7 sm:h-7 ${
                            isFilled
                              ? 'fill-[#00F5FF] text-[#00F5FF] filter drop-shadow-[0_0_8px_rgba(0,245,255,0.5)]'
                              : 'text-white/10 fill-white/5'
                          }`}
                        />
                      )
                    })}
                  </div>
                  
                  <span className="font-lexend text-[14px] text-gray-400 font-medium tracking-wide translate-x-1 mt-1">
                    {totalApproved} verified rating{totalApproved === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Vertical Divider for Desktop */}
                <div className="hidden lg:block w-[1px] bg-white/10" />

                {/* Distribution Bars */}
                <div className="flex flex-col justify-center gap-3 w-full max-w-[450px]">
                  {distribution.map((dist) => (
                    <div key={dist.label} className="flex items-center justify-between gap-4 group">
                      
                      {/* Bar Container */}
                      <div className="relative flex-1 h-[8px] sm:h-[10px] bg-white/5 rounded-full overflow-hidden border border-white/5">
                        <div 
                          className="absolute left-0 top-0 h-full bg-gradient-to-r from-[#00F5FF] to-[#7B2FFF] rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(0,245,255,0.5)]"
                          style={{ width: `${dist.percent}%` }}
                        />
                      </div>
                      
                      <div className="flex items-center gap-3 w-[100px] justify-end font-lexend text-[13px]">
                        <span className="text-white/90 font-bold w-5 text-right">{dist.label}.0</span>
                        <span className="text-gray-500 w-14 text-right whitespace-nowrap">{dist.count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Review Cards marquee */}
              <TestimonialsList reviews={reviews} />
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

