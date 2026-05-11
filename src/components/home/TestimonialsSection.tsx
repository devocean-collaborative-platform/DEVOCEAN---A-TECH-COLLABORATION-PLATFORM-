import React from 'react'
import { createAdminClient } from '@/lib/supabase/server'
import { TestimonialsList, PublicReview } from './TestimonialsList'
import { ReviewTrigger } from './ReviewTrigger'
import { Star, Lock, UserPlus } from 'lucide-react'
import { auth } from '@clerk/nextjs/server'
import { getServerUserRole } from '@/lib/auth-utils'
import Link from 'next/link'

// ... (PlatformReviewStats interface remains the same)

export async function TestimonialsSection() {
  const { userId } = await auth()
  const supabase = await createAdminClient()
  const userRole = await getServerUserRole()

  // ── AUTH CHECK ─────────────────────────────────────────────────────────────
  if (!userId) {
    return (
      <section className="relative w-full bg-[#0A0A0A] pt-12 pb-16 px-[24px] sm:px-[32px] overflow-hidden border-t border-white/5">
        <div className="max-w-4xl mx-auto flex flex-col items-center relative z-10">
          <div className="w-full flex flex-col items-center justify-center py-16 text-center bg-[#111111] border border-[#7B2FFF]/20 rounded-[32px] shadow-[0_0_50px_rgba(123,47,255,0.1)] relative overflow-hidden group">
            {/* Background elements */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#7B2FFF]/50 to-transparent" />
            
            <div className="w-16 h-16 bg-[#7B2FFF]/20 border border-[#7B2FFF]/30 rounded-full flex items-center justify-center mb-6 relative z-10 shadow-[0_0_20px_rgba(123,47,255,0.3)]">
              <Lock className="w-7 h-7 text-[#7B2FFF]" />
            </div>

            <h2 className="text-white font-lexend font-bold text-[24px] sm:text-[30px] mb-3 tracking-tight leading-tight relative z-10 uppercase">
              REVIEWS ARE <span className="text-[#7B2FFF]">LOCKED</span>
            </h2>
            
            <p className="text-gray-400 font-mona text-[14px] sm:text-[16px] mb-8 max-w-md leading-relaxed relative z-10 px-4">
              Please <span className="text-white font-bold underline decoration-[#7B2FFF]/50">login or register</span> to view what our community is saying about Nebula.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 relative z-10">
              <Link 
                href="/sign-in"
                className="px-6 py-3 rounded-xl bg-[#7B2FFF] text-white font-lexend font-bold text-[14px] hover:bg-[#6A25E0] transition-all"
              >
                Login to Unlock
              </Link>
              <Link 
                href="/sign-up"
                className="px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-lexend font-bold text-[14px] hover:bg-white/10 transition-all"
              >
                Register Now
              </Link>
            </div>
          </div>
        </div>
      </section>
    )
  }

  // Use resolved role, default to 'client' only if not found
  const role = userRole || 'client'

  // ── FETCH REVIEWS BY ROLE ──────────────────────────────────────────────────
  const reviewsRes = await supabase
    .from('public_platform_reviews' as any)
    .select('*')
    .eq('user_role', role)
    .limit(50)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })

  const reviews = (reviewsRes.data || []) as any[] as PublicReview[]

  const averageRating = reviews.length > 0 
    ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length 
    : 0
  
  const avgRatingDisplay = averageRating.toFixed(1)

  const sectionHeading = role === 'developer' ? (
    <>WHAT OUR <span className="text-blue-500 bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent text-[0.9em]">DEVELOPERS</span> SAY ABOUT DEVOCEAN</>
  ) : (
    <>WHAT OUR <span className="text-blue-500 bg-gradient-to-r from-blue-600 to-cyan-500 bg-clip-text text-transparent text-[0.9em]">CLIENTS</span> SAY ABOUT DEVOCEAN</>
  )

  return (
    <section className="relative w-full bg-[#FFFFFF] pt-6 pb-8 px-6 overflow-hidden border-t border-slate-100">
      {/* White Smoky Background Elements */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-slate-50/80 blur-[150px] rounded-full opacity-50" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-slate-100/60 blur-[150px] rounded-full opacity-40" />
        <div className="absolute top-[30%] left-[20%] w-[40%] h-[40%] bg-white blur-[120px] rounded-full opacity-60" />
        <div className="absolute inset-0 opacity-[0.05] mix-blend-multiply bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
      </div>

      <div className="max-w-[1440px] mx-auto relative z-10 flex flex-col items-center">
        {/* Header */}
        <div className="text-center mb-6 max-w-4xl">
           <h2 className="text-2xl md:text-4xl font-lexend font-black tracking-tighter mb-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-500 bg-clip-text text-transparent uppercase leading-tight">
             {sectionHeading}
           </h2>
           <div className="w-24 h-1.5 bg-gradient-to-r from-purple-500 via-slate-200 to-blue-500 mx-auto rounded-full shadow-[0_0_15px_rgba(168,85,247,0.2)]" />
           
           {/* Rating Badge */}
           <div className="mt-8 inline-flex items-center gap-3 px-5 py-2 rounded-full bg-white/50 backdrop-blur-md border border-slate-200 shadow-sm">
             <div className="flex gap-0.5">
               {[1,2,3,4,5].map((s) => (
                 <Star key={s} className={`w-3.5 h-3.5 ${s <= Math.round(averageRating) ? 'fill-yellow-500 text-yellow-500' : 'text-slate-200'}`} />
               ))}
             </div>
             <span className="text-xs font-black text-slate-900">{avgRatingDisplay} / 5.0</span>
             <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest border-l border-slate-200 pl-3">{reviews.length} Verified Reviews</span>
           </div>
        </div>

        {/* The Marquee List */}
        <div className="w-full">
           <TestimonialsList reviews={reviews} />
        </div>

        {/* Manual Review Trigger */}
        <ReviewTrigger role={role} />
      </div>
    </section>
  )
}

