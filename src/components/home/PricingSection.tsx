'use client'

import React, { useState } from 'react'
import { Check } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils/cn'
import { UpgradePromptPopup } from '@/components/subscription/UpgradePromptPopup'
import { FreeWelcomePopup } from '@/components/subscription/FreeWelcomePopup'
import { motion } from 'framer-motion'

export function PricingSection() {
  const router = useRouter()
  const { isLoaded, isSignedIn } = useAuth()
  const [showPopup, setShowPopup] = useState(false)
  const [showFreeWelcome, setShowFreeWelcome] = useState(false)
  const [billedYearly, setBilledYearly] = useState(false)

  const { data: userLimits } = useQuery({
    queryKey: ['user-limits'],
    queryFn: async () => {
      const res = await fetch('/api/users/me/limits')
      if (!res.ok) throw new Error('Failed to fetch user limits')
      return res.json()
    },
    enabled: isLoaded && isSignedIn
  })

  const isProOrAdmin = userLimits?.plan === 'pro' || userLimits?.is_admin

  const handleProClick = async () => {
    if (!isLoaded) return
    if (!isSignedIn) {
      router.push('/signup?intent=upgrade')
      return
    }
    if (!isProOrAdmin) {
      setShowPopup(true)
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

  const plans = [
    {
      name: 'Free Plan',
      price: 'Free',
      features: [
        'Complete profile creation',
        'Browse all 27 tech domains',
        '3 lifetime collaboration requests',
        '3 lifetime project uploads',
        'Unlimited community access'
      ],
      isPrimary: false,
      onClick: () => setShowFreeWelcome(true),
      buttonText: isSignedIn ? 'Go to Dashboard' : 'Get Started',
    },
    {
      name: 'Standard Plan',
      price: billedYearly ? '₹999/y' : '₹99/m',
      features: [
        '10 collaboration requests / month',
        '10 project uploads',
        'Priority email support',
        'Expanded community access',
        'Advanced workspace features'
      ],
      isPrimary: true,
      onClick: handleProClick,
      buttonText: 'Get Started',
    },
    {
      name: 'Pro Plan',
      price: billedYearly ? '₹1999/y' : '₹199/m',
      features: [
        'Unlimited collaboration requests',
        'Unlimited project uploads',
        '24/7 priority support',
        'Verified badge on profile',
        'Team ownership authority'
      ],
      isPrimary: false,
      onClick: handleProClick,
      buttonText: isProOrAdmin ? 'Active Subscription' : 'Get Started',
    }
  ]

  return (
    <section className="w-full bg-[#050505] min-h-screen py-32 px-6 relative flex flex-col items-center justify-center overflow-hidden">
      {/* Background massive text */}
      <div className="absolute top-[2%] left-1/2 -translate-x-1/2 w-full text-center z-0 pointer-events-none select-none">
        <h1 className="text-[18vw] sm:text-[14vw] font-orbitron font-black bg-gradient-to-b from-white via-cyan-400 to-cyan-700 bg-clip-text text-transparent leading-none tracking-tighter opacity-80">
          Pricing
        </h1>
      </div>

      <div className="max-w-[1000px] w-full mx-auto relative z-10 mt-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {plans.map((plan, idx) => (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              key={idx}
              className="bg-transparent backdrop-blur-3xl border border-white/10 rounded-[32px] p-8 flex flex-col hover:border-white/20 transition-colors shadow-2xl shadow-black/50"
            >
              <div className="mb-12">
                <p className="font-lexend text-zinc-400 text-sm mb-4">{plan.name}</p>
                <h3 className="font-lexend font-bold text-[36px] lg:text-[44px] bg-gradient-to-r from-white to-zinc-600 bg-clip-text text-transparent leading-none">
                  {plan.price}
                </h3>
              </div>

              <div className="flex-1 space-y-5 mb-12">
                {plan.features.map((feat, i) => (
                  <div key={i} className="flex items-center gap-4">
                    <div className="w-5 h-5 rounded-full bg-zinc-800 flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="font-lexend text-zinc-400 text-[13px] leading-tight">{feat}</span>
                  </div>
                ))}
              </div>

              <button 
                onClick={plan.onClick}
                className={cn(
                  "w-full h-12 rounded-full font-lexend font-semibold text-sm transition-transform active:scale-[0.98]",
                  plan.isPrimary 
                    ? "bg-white text-black hover:bg-zinc-200" 
                    : "bg-[#0B0B10] text-white border border-white/10 hover:bg-white/5"
                )}
              >
                {plan.buttonText}
              </button>
            </motion.div>
          ))}
        </div>

        {/* Billed Yearly Toggle */}
        <div className="mt-12 flex items-center justify-center md:justify-start gap-4">
          <button 
            onClick={() => setBilledYearly(!billedYearly)}
            className="w-12 h-6 rounded-full bg-white p-1 transition-colors relative flex items-center"
          >
            <motion.div 
              className="w-4 h-4 rounded-full bg-black shadow-sm"
              animate={{ x: billedYearly ? 24 : 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
          </button>
          <span className="font-lexend text-zinc-400 text-sm">Billed Yearly</span>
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
