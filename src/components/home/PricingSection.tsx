'use client'

import React, { useState } from 'react'
import { Check, ArrowRight } from 'lucide-react'
import { ShinyButton } from '@/components/ui/ShinyButton'
import { useRouter } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils/cn'
import { UpgradePromptPopup } from '@/components/subscription/UpgradePromptPopup'
import { FreeWelcomePopup } from '@/components/subscription/FreeWelcomePopup'

export function PricingSection() {
  const router = useRouter()
  const { isLoaded, isSignedIn } = useAuth()
  const [showPopup, setShowPopup] = useState(false)
  const [showFreeWelcome, setShowFreeWelcome] = useState(false)

  const { data: userLimits } = useQuery({
    queryKey: ['user-limits'],
    queryFn: async () => {
      const res = await fetch('/api/users/me/limits')
      if (!res.ok) throw new Error('Failed to fetch user limits')
      return res.json()
    },
    enabled: isLoaded && isSignedIn
  })

  // Admins count as Pro for UI visual purposes in the pricing cards
  const isProOrAdmin = userLimits?.plan === 'pro' || userLimits?.is_admin

  const handleProClick = async () => {
    if (!isLoaded) return
    
    if (!isSignedIn) {
      router.push('/signup?intent=upgrade')
      return
    }

    if (!isProOrAdmin) {
      setShowPopup(true)
      // Log prompt
      try {
        await fetch('/api/upgrade-prompt/log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt_type: 'home_page_cta' })
        })
      } catch (err) {
        console.error('Logging failed', err)
      }
    }
  }

  return (
    <section className="w-full bg-[#000000] py-20 md:py-32 px-4 md:px-6 relative z-10 overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-5xl h-[500px] bg-brand-purple/5 blur-[150px] rounded-full pointer-events-none opacity-40" />

      <div className="max-w-6xl mx-auto relative z-10 px-4 sm:px-6">
        <div className="text-center mb-12 md:mb-20 animate-fade-in-up">
          <h2 className="font-lexend font-bold text-[30px] sm:text-[36px] md:text-[50px] text-white leading-tight max-w-3xl mx-auto">
            Choose your <span className="text-[#7B2FFF]">access level</span>.
          </h2>
        </div>


        <div className={cn(
          "grid gap-8 max-w-4xl mx-auto items-stretch",
          userLimits?.is_admin ? "grid-cols-1 max-w-md" : "grid-cols-1 md:grid-cols-2"
        )}>
          
          {/* FREE CARD */}
          {!userLimits?.is_admin && (
            <div className="flex flex-col h-full bg-[#050505] rounded-[24px] p-8 md:p-10 transition-transform duration-500 hover:-translate-y-2"
                 style={{ border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              
              <div className="mb-8">
                <h3 className="font-lexend font-bold text-[32px] text-white leading-none mb-4">FREE</h3>
                <div className="flex items-baseline gap-2 mb-2">
                  <span className="font-lexend font-bold text-[48px] text-[#A0A0A0] leading-none">₹0</span>
                  <span className="font-lexend font-bold text-[24px] text-[#A0A0A0]">/ month</span>
                </div>
                <p className="font-mona text-[13px] text-[#555555]">Forever free</p>
              </div>
  
              <div className="flex-1 mb-10">
                <ul className="space-y-4">
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-white/50 shrink-0 mt-0.5" />
                    <span className="font-mona text-[15px] text-white/80">Complete profile creation</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-white/50 shrink-0 mt-0.5" />
                    <span className="font-mona text-[15px] text-white/80">Browse all 27 tech domains</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-white/50 shrink-0 mt-0.5" />
                    <div className="flex flex-col">
                      <span className="font-mona text-[15px] text-white/80">3 lifetime collaboration requests</span>
                      <span className="font-mona text-[12px] text-white/40 mt-1">Only accepted ones count</span>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-white/50 shrink-0 mt-0.5" />
                    <span className="font-mona text-[15px] text-white/80">3 lifetime project uploads</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-white/50 shrink-0 mt-0.5" />
                    <span className="font-mona text-[15px] text-white/80">Unlimited opinions & community</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-white/50 shrink-0 mt-0.5" />
                    <span className="font-mona text-[15px] text-white/80">Join unlimited teams as member</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-white/50 shrink-0 mt-0.5" />
                    <span className="font-mona text-[15px] text-white/80">Encrypted team workspace</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-white/50 shrink-0 mt-0.5" />
                    <span className="font-mona text-[15px] text-white/80">Profile discovery & search</span>
                  </li>
                </ul>
              </div>
  
              <ShinyButton 
                variant="default" 
                className="w-full justify-center h-[52px] rounded-full border-white/10 bg-white/5 text-white text-[15px] group"
                onClick={() => setShowFreeWelcome(true)}
              >
                <div className="flex items-center gap-2">
                  <span>{isSignedIn ? 'Go to Dashboard' : 'Get Started Free'}</span>
                  <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" />
                </div>
              </ShinyButton>
            </div>
          )}

          {/* PRO CARD */}
          <div className="relative flex flex-col h-full bg-[#050505] rounded-[24px] p-8 md:p-10 transition-transform duration-500 hover:-translate-y-2 shadow-[0_0_80px_rgba(123,47,255,0.15)]"
               style={{ border: '1px solid rgba(123, 47, 255, 0.60)' }}>
            
            {/* Inner Glow */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#7B2FFF]/10 via-transparent to-transparent pointer-events-none rounded-[24px]" />
            
            {/* Popular Badge */}
            <div className="absolute -top-[14px] left-1/2 -translate-x-1/2 bg-brand-cyan/20 backdrop-blur-md border border-brand-cyan/50 text-brand-cyan px-4 py-1 rounded-full font-lexend font-bold text-[12px] tracking-wider uppercase whitespace-nowrap shadow-[0_0_15px_rgba(45,212,191,0.2)]">
              Most Popular
            </div>

            <div className="mb-8 relative z-10">
              <h3 className="font-lexend font-bold text-[32px] text-white leading-none mb-4">PRO</h3>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="font-lexend font-bold text-[48px] text-[#7B2FFF] leading-none">₹199</span>
                <span className="font-lexend font-bold text-[24px] text-[#7B2FFF]">/ month</span>
              </div>
              <p className="font-mona text-[13px] text-[#A0A0A0]">Cancel anytime</p>
            </div>

            <div className="flex-1 mb-10 relative z-10">
              <ul className="space-y-4">
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <div className="flex flex-col">
                    <span className="font-mona text-[15px] text-white">20 collaboration requests/month</span>
                    <span className="font-mona text-[12px] text-[#A0A0A0] mt-1">Only accepted count · Resets monthly</span>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">5 project uploads per month</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">Priority in search results</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">Verified badge on profile</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">Save unlimited profiles for future collaboration</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">Team ownership authority</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">Advanced workspace features</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">All future features included</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">Unlimited team ownership</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#7B2FFF] shrink-0 mt-0.5" />
                  <span className="font-mona text-[15px] text-white">All Free features included</span>
                </li>
              </ul>
            </div>

            <div className="relative z-10 w-full">
              {!isSignedIn ? (
                <button
                  onClick={handleProClick}
                  className="w-full h-[52px] rounded-full bg-[#7B2FFF] hover:bg-[#6A22E5] text-white font-lexend font-medium text-[15px] flex justify-center items-center gap-2 transition-colors"
                >
                  Get Pro → Sign Up First
                </button>
              ) : isProOrAdmin ? (
                <button
                  disabled
                  className="w-full h-[52px] rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E] font-lexend font-bold text-[15px] flex justify-center items-center gap-2 cursor-default"
                >
                  <Check className="w-5 h-5" /> 
                  You're on Pro
                </button>
              ) : (
                <button
                  onClick={handleProClick}
                  className="w-full h-[52px] rounded-full bg-[#7B2FFF] hover:bg-[#6A22E5] shadow-[0_0_20px_rgba(123,47,255,0.4)] text-white font-lexend font-medium text-[15px] flex justify-center items-center gap-2 transition-all active:scale-95"
                >
                  Get Pro Now — ₹199/month
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-16 text-center space-y-2">
          <p className="font-mona text-[12px] text-[#555555]">
            🔒 Secure payment via Razorpay · UPI, Cards, NetBanking accepted
          </p>
          <p className="font-mona text-[12px] text-[#555555]">
            ✓ 30-day money-back guarantee · ✓ Cancel anytime
          </p>
        </div>
      </div>

      <UpgradePromptPopup 
        isOpen={showPopup}
        trigger="home_page_cta"
        limits={userLimits}
        onClose={() => setShowPopup(false)}
      />

      <FreeWelcomePopup 
        isOpen={showFreeWelcome}
        onClose={() => setShowFreeWelcome(false)}
      />
    </section>
  )
}

