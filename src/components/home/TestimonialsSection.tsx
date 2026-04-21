import React from 'react'
import { createClient } from '@/lib/supabase/server'
import { TestimonialsList, PublicReview } from './TestimonialsList'
import BorderGlow from '../ui/BorderGlow'
import { Star } from 'lucide-react'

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
  const supabase = await createClient()

  const reviewsRes = await supabase
    .from('public_platform_reviews' as any)
    .select('*')
    .limit(50)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })

  const reviews = (reviewsRes.data || []) as any[] as PublicReview[]

  // Dynamic calculation for real-time accuracy and zero-sync issues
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

  return (
    <section className="relative w-full bg-white py-[120px] px-[24px] sm:px-[32px] border-t border-black/[0.05] overflow-hidden">
      
      <div className="max-w-6xl mx-auto flex flex-col items-center relative z-10">
        
        {reviews.length === 0 ? (
          /* ── EMPTY STATE ───────────────────────────────────────────────── */
          <div className="flex flex-col items-center justify-center py-20 text-center bg-gray-50 border border-black/[0.05] rounded-3xl w-full max-w-4xl shadow-sm">
            <div className="w-20 h-20 bg-purple-50 border border-purple-100 rounded-full flex items-center justify-center mb-6">
              <Star className="w-10 h-10 text-purple-600 opacity-60" />
            </div>
            <h3 className="text-black font-lexend text-[24px] mb-2 font-medium">
              Be the first to review NEBULA
            </h3>
            <p className="text-gray-500 font-mona text-[15px]">
              Reviews appear after verification
            </p>
          </div>
        ) : (
          /* ── REVIEWS COMPONENT ───────────────────────────────────────────── */
          <div className="w-full flex flex-col items-center">
            
            {/* New Heading - Smaller */}
            <h2 className="text-black font-lexend font-bold text-[26px] sm:text-[32px] text-center mb-10 tracking-tight uppercase">
              WHAT OUR <span className="text-[#00F5FF] drop-shadow-[0_0_8px_rgba(0,245,255,0.2)]">USERS</span> SAY ABOUT NEBULA
            </h2>

            {/* Clean White Container - Slightly more compact */}
            <div className="w-full bg-[#fcfcfc] border border-black/[0.03] rounded-[24px] shadow-[0_15px_30px_rgba(0,0,0,0.02)]">
              <div className="relative w-full px-6 py-10 sm:px-12 sm:py-10 overflow-hidden">
                
                <h3 className="text-black font-lexend font-bold text-[24px] sm:text-[28px] mb-10 tracking-tight">
                  Reviews
                </h3>

                {/* Stats Dashboard */}
                <div className="flex flex-col lg:flex-row items-stretch justify-start lg:justify-between gap-8 lg:gap-16 w-full">
                  
                  {/* Overall Average - Smaller text */}
                  <div className="flex flex-col text-left justify-center flex-shrink-0">
                    <div className="flex items-center mb-1">
                      <span className="text-black font-lexend font-bold text-[64px] leading-none">
                        {avgRatingDisplay}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-1.5 mb-3">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const isFilled = star <= Math.round(averageRating)
                        return (
                          <Star
                            key={star}
                            className={`w-6 h-6 sm:w-7 sm:h-7 ${
                              isFilled
                                ? 'fill-[#00F5FF] text-[#00F5FF] filter drop-shadow-[0_1px_2px_rgba(0,245,255,0.3)]'
                                : 'text-gray-100 fill-gray-100'
                            }`}
                          />
                        )
                      })}
                    </div>
                    
                    <span className="font-lexend text-[14px] text-gray-500 font-medium tracking-wide translate-x-1">
                      {totalApproved} rating{totalApproved === 1 ? '' : 's'}
                    </span>
                  </div>

                  {/* Vertical Divider for Desktop */}
                  <div className="hidden lg:block w-[1px] bg-black/[0.05]" />

                  {/* Distribution Bars */}
                  <div className="flex flex-col justify-center gap-2.5 w-full max-w-[450px]">
                    {distribution.map((dist) => (
                      <div key={dist.label} className="flex items-center justify-between gap-4 group">
                        
                        {/* Bar Container - Deep Black background */}
                        <div className="relative flex-1 h-[8px] bg-black rounded-full overflow-hidden border border-black/[0.05]">
                          <div 
                            className="absolute left-0 top-0 h-full bg-[#00F5FF] rounded-full transition-all duration-1000 ease-out"
                            style={{ width: `${dist.percent}%` }}
                          />
                        </div>
                        
                        <div className="flex items-center gap-3 w-[100px] justify-end font-lexend text-[13px]">
                          <span className="text-black font-bold w-5 text-right">{dist.label}.0</span>
                          <span className="text-gray-400 w-14 text-right whitespace-nowrap">{dist.count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* List of Testimonials */}
                <TestimonialsList reviews={reviews} />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
