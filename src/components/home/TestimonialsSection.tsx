import React from 'react'
import { createAdminClient } from '@/lib/supabase/server'
import { TestimonialsList, PublicReview } from './TestimonialsList'
import { ReviewTrigger } from './ReviewTrigger'
import { Star, Lock, UserPlus, Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import { auth } from '@clerk/nextjs/server'
import { getServerUserRole } from '@/lib/auth-utils'
import Link from 'next/link'

export async function TestimonialsSection() {
  const { userId } = await auth()
  const supabase = await createAdminClient()
  const userRole = await getServerUserRole()

  // ── AUTH CHECK (Light Themed Locked State) ──────────────────────────────────
  if (!userId) {
    return (
      <section className="relative w-full bg-[#050505] py-12 px-6 overflow-hidden">
        <div className="max-w-4xl mx-auto flex flex-col items-center relative z-10">
          <div className="w-full flex flex-col items-center justify-center py-20 text-center bg-[#13131A] border border-white/10 rounded-[48px] shadow-xl shadow-black/50 relative overflow-hidden group">
            
            <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-transparent via-blue-500/20 to-transparent" />
            
            <div className="w-20 h-20 bg-blue-500/10 border border-blue-500/20 rounded-3xl flex items-center justify-center mb-8 relative z-10">
              <Lock className="w-8 h-8 text-blue-500" />
              <div className="absolute -top-2 -right-2 w-6 h-6 bg-[#13131A] border border-white/10 rounded-full flex items-center justify-center shadow-sm">
                <Sparkles className="w-3 h-3 text-blue-400" />
              </div>
            </div>

            <h2 className="text-white font-lexend font-black text-[28px] md:text-[40px] mb-4 tracking-tight leading-tight relative z-10">
              Verified <span className="text-blue-500">Reviews</span> Locked.
            </h2>
            
            <p className="text-zinc-400 font-fredoka text-lg mb-10 max-w-md leading-relaxed relative z-10 px-6">
              Join the network of professional builders to read verified testimonials and see who's shipping real results.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 relative z-10 w-full max-w-sm px-6">
              <Link 
                href="/sign-in"
                className="flex-1 px-8 py-4 rounded-2xl bg-blue-600 text-white font-lexend font-bold text-center hover:bg-blue-700 transition-all shadow-lg shadow-blue-600/20 active:scale-95"
              >
                Log In
              </Link>
              <Link 
                href="/sign-up"
                className="flex-1 px-8 py-4 rounded-2xl bg-white/5 border border-white/10 text-white font-lexend font-bold text-center hover:border-white/20 transition-all active:scale-95"
              >
                Join Now
              </Link>
            </div>
            
            {/* Subtle mesh background for the card */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-20%,rgba(37,99,235,0.05),transparent)] pointer-events-none" />
          </div>
        </div>
      </section>
    )
  }

  const role = userRole || 'client'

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
    <>Builder <span className="text-blue-500">Testimonials</span>.</>
  ) : (
    <>Partner <span className="text-blue-500">Feedback</span>.</>
  )

  return (
    <section className="relative w-full bg-[#050505] py-16 px-6 overflow-hidden">
      <div className="max-w-7xl mx-auto relative z-10 flex flex-col items-center">
        
        <div className="text-center flex flex-col items-center mb-16 w-full max-w-4xl">
           <div 
             className="inline-block px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-500 text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase mb-6"
           >
             Community Voice
           </div>
           <h2 className="text-[28px] sm:text-[36px] md:text-[56px] font-lexend font-black tracking-tight mb-6 text-white leading-tight">
             {sectionHeading}
           </h2>
           
           <div className="inline-flex items-center gap-2 sm:gap-4 px-4 sm:px-6 py-2 rounded-full bg-white/5 border border-white/10 shadow-sm overflow-hidden whitespace-nowrap">
             <div className="flex gap-0.5 sm:gap-1">
               {[1,2,3,4,5].map((s) => (
                 <Star key={s} className={`w-2.5 h-2.5 sm:w-4 sm:h-4 ${s <= Math.round(averageRating) ? 'fill-yellow-400 text-yellow-400' : 'text-white/10'}`} />
               ))}
             </div>
             <span className="text-[10px] sm:text-sm font-lexend font-black text-white">{avgRatingDisplay} / 5.0</span>
             <span className="h-2 sm:h-4 w-px bg-white/10" />
             <span className="text-[7px] sm:text-[10px] text-zinc-400 font-bold uppercase tracking-widest">{reviews.length} Verified Reviews</span>
           </div>
        </div>

        <div className="w-full">
           <TestimonialsList reviews={reviews} />
        </div>

        <div className="mt-20">
          <ReviewTrigger role={role} />
        </div>
      </div>
      
      {/* Decorative background mesh */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(37,99,235,0.02),transparent)] pointer-events-none" />
    </section>
  )
}
