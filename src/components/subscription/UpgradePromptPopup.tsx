'use client'

import { useState, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { ShinyCard } from '@/components/ui/ShinyCard'
import Image from 'next/image'
import BorderGlow from '@/components/ui/BorderGlow'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type TriggerType = '24h_cycle' | 'collab_limit' | 'project_limit' | 'save_profile_attempt' | 'home_page_cta'

interface CollabLimits {
  used: number
  limit: number
  remaining: number
  limit_type: 'lifetime' | 'monthly' | 'unlimited'
  status: 'available' | 'last_request' | 'exhausted' | 'unlimited'
  resets_at: string | null
}

interface ProjectLimits {
  uploaded: number
  limit: number
  remaining: number
  limit_type: 'lifetime' | 'monthly' | 'unlimited'
  status: 'available' | 'last_project' | 'exhausted' | 'unlimited'
  resets_at: string | null
}

interface SavedProfileLimits {
  count: number
  limit: number
  can_save: boolean
}

export interface LimitsResponse {
  plan: 'free' | 'pro' | 'admin'
  is_admin: boolean
  subscription_status: string
  billing_cycle_end: string | null
  days_until_renewal: number | null
  collaboration: CollabLimits
  projects: ProjectLimits
  saved_profiles: SavedProfileLimits
  can_send_collab: boolean
  can_upload_project: boolean
  can_save_profile: boolean
  has_verified_badge: boolean
  has_priority_search: boolean
}

interface UpgradePromptPopupProps {
  isOpen: boolean
  trigger: TriggerType
  onClose: () => void
  onUpgradeClick?: () => void // Optional since we handle it internally as specified
  limits: LimitsResponse | null
}

// ─────────────────────────────────────────────────────────────────────────────
// Razorpay Types
// ─────────────────────────────────────────────────────────────────────────────
// (Using global window.Razorpay declared in src/hooks/useRazorpay.ts or casting to any)

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export function UpgradePromptPopup({ isOpen, trigger, onClose, limits }: UpgradePromptPopupProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [paymentSuccess, setPaymentSuccess] = useState(false)
  const queryClient = useQueryClient()

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleDismiss = useCallback(() => {
    // Allows logging dismissal if needed, then close
    onClose()
  }, [onClose])

  // Hide the navbar and lock scroll globally while popup is open
  useEffect(() => {
    const header = document.querySelector('header')
    if (isOpen) {
      if (header) {
        header.style.opacity = '0'
        header.style.pointerEvents = 'none'
      }
      document.body.style.overflow = 'hidden'
    } else {
      if (header) {
        header.style.opacity = '1'
        header.style.pointerEvents = 'auto'
      }
      document.body.style.overflow = 'unset'
    }
    return () => {
      if (header) {
        header.style.opacity = '1'
        header.style.pointerEvents = 'auto'
      }
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (typeof window !== 'undefined' && window.Razorpay) {
        resolve(true)
        return
      }
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.onload = () => resolve(true)
      script.onerror = () => resolve(false)
      document.body.appendChild(script)
    })
  }

  const handleGetPro = async () => {
    setIsLoading(true)

    try {
      // 1. Load Razorpay script
      const isLoaded = await loadRazorpayScript()
      if (!isLoaded) {
        toast.error('Failed to load payment gateway')
        setIsLoading(false)
        return
      }

      // 2. Init subscription via our backend
      const subRes = await fetch('/api/payments/subscribe', { method: 'POST' })
      const subData = await subRes.json()

      if (!subRes.ok) {
        toast.error(subData.message || 'Failed to start checkout')
        setIsLoading(false)
        return
      }

      // 3. Open Razorpay modal
      const rzp = new (window as any).Razorpay({
        key: subData.key_id,
        subscription_id: subData.subscription_id,
        name: 'DEVOCEAN',
        description: 'Pro Plan — ₹199/month',
        image: '/logo-original.png',
        theme: { color: '#7B2FFF' },
        prefill: {
          name: subData.user_name || '',
          email: subData.user_email || '',
        },
        handler: async function (response: any) {
          // 4. Verify payment
          try {
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_subscription_id: response.razorpay_subscription_id,
                razorpay_signature: response.razorpay_signature,
              }),
            })

            const verifyData = await verifyRes.json()

            if (verifyData.success) {
              setPaymentSuccess(true)
              queryClient.invalidateQueries({ queryKey: ['user-limits'] })
              queryClient.invalidateQueries({ queryKey: ['user-subscription'] })
              setTimeout(() => {
                onClose()
                // reset state after animating out
                setTimeout(() => setPaymentSuccess(false), 500)
              }, 3000)
            } else {
              toast.error(verifyData.error || 'Payment verification failed')
              setIsLoading(false)
            }
          } catch (err) {
            console.error('Verify error:', err)
            toast.error('Payment verification failed')
            setIsLoading(false)
          }
        },
        modal: {
          ondismiss: () => {
            setIsLoading(false)
          },
        },
      })
      
      rzp.open()
    } catch (error) {
      console.error('Checkout error:', error)
      toast.error('Something went wrong')
      setIsLoading(false)
    }
  }

  // ── Render Content based on state ──────────────────────────────────────────

  const getHeadline = () => {
    switch (trigger) {
      case '24h_cycle': return 'Unlock the Full DEVOCEAN Experience'
      case 'collab_limit': return `You've Built ${limits?.collaboration?.used || 3} Real Teams 🎉`
      case 'project_limit': return `${limits?.projects?.uploaded || 3} Projects Shared with the Community 🎉`
      case 'save_profile_attempt': return 'Save Profiles for Future Collaboration'
      default: return 'Unlock DEVOCEAN Pro'
    }
  }

  const getSubHeadline = () => {
    switch (trigger) {
      case '24h_cycle': return '₹199/month — Everything, unlimited.'
      case 'collab_limit': return 'Upgrade for 20 collaborations every month'
      case 'project_limit': return 'Upgrade for 5 new projects every month'
      case 'save_profile_attempt': return 'Pro users save unlimited profiles'
      default: return 'Get access to all premium features'
    }
  }

  // Don't render anything server-side or if not open
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  const content = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center pointer-events-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-[#000000]/95 backdrop-blur-2xl"
            onClick={isLoading || paymentSuccess ? undefined : handleDismiss}
          />

          {/* Modal Content */}
          <motion.div
            initial={{ scale: 0.93, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.93, opacity: 0 }}
            transition={{ duration: 0.18, type: 'spring', bounce: 0, ease: 'easeOut' }}
            className="relative z-10 w-full max-w-[340px] mx-4"
          >
            <BorderGlow 
              glowColor="260 100 60" 
              backgroundColor="#0A0A0A"
              borderRadius={20}
              glowIntensity={0.8}
              animated={true}
              colors={['#7B2FFF', '#00F5FF', '#7B2FFF']}
            >
            {paymentSuccess ? (
              <div className="flex flex-col items-center justify-center px-8 py-16 text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', bounce: 0.5, duration: 0.6 }}
                  className="w-14 h-14 rounded-full bg-green-500/20 text-green-500 flex items-center justify-center mb-6"
                >
                  <CheckCircle2 size={32} />
                </motion.div>
                <h2 className="font-lexend font-bold text-[24px] text-white tracking-tight mb-2">
                  🎉 Welcome to DEVOCEAN Pro!
                </h2>
                <div className="flex items-center gap-2 mb-2">
                  <p className="font-mona text-[14px] text-cyan-400 font-medium">
                    20 collaborations/month · 5 projects/month · All features unlocked
                  </p>
                </div>
                <div className="flex items-center gap-1.5 mt-4 text-[#888888] font-mona text-[13px]">
                  <span>Redirecting</span>
                  <motion.div
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                  >
                    ...
                  </motion.div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col text-left p-4 sm:p-5">
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex flex-col">
                    <div className="w-5 h-5 rounded bg-[#222222] flex items-center justify-center mb-2">
                       <span className="text-[10px] font-bold text-white">N</span>
                    </div>
                    <h2 className="font-lexend font-bold text-[18px] sm:text-[20px] text-white tracking-tight leading-tight mb-1">
                      {getHeadline()}
                    </h2>
                    <p className="font-mona text-[12px] text-[#A0A0A0]">
                      {getSubHeadline()}
                    </p>
                  </div>
                  <button
                    onClick={handleDismiss}
                    disabled={isLoading}
                    className="p-1 text-[#666666] hover:text-white hover:bg-[#222222] rounded-md transition-colors"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Achievement Section */}
                <ShinyCard className="mb-4 p-3 rounded-xl border border-white/5 bg-[#1A1A1A]/50">
                  <p className="font-mona text-[11px] text-[#A0A0A0] mb-2">Your DEVOCEAN activity so far:</p>
                  <ul className="space-y-1.5 font-mona text-[11px] text-white">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={12} className="text-green-500" />
                      {limits?.collaboration?.used || 0} successful collaborations
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={12} className="text-green-500" />
                      {limits?.projects?.uploaded || 0} projects showcased
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={12} className="text-green-500" />
                      Member of 1+ active teams
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 size={12} className="text-green-500" />
                      Profile visible to 100+ domain professionals
                    </li>
                  </ul>
                </ShinyCard>

                {/* Feature Comparison */}
                <div className="mb-5">
                  <div className="grid grid-cols-12 mb-2 pb-1.5 border-b border-white/10 font-mona font-medium text-[10px] tracking-wide uppercase">
                    <div className="col-span-4 text-[#666666]">Features</div>
                    <div className="col-span-4 text-[#888888] text-center">Free</div>
                    <div className="col-span-4 text-[#7B2FFF] text-center font-bold">Pro ₹199</div>
                  </div>
                  
                  <div className="space-y-2 font-mona text-[11px]">
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-4 text-[#A0A0A0]">Collab sends</div>
                      <div className="col-span-4 text-[#555555] text-center">3 lifetime</div>
                      <div className="col-span-4 text-white text-center flex items-center justify-center gap-1">
                        20/mo <CheckCircle2 size={10} className="text-cyan-400" />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-4 text-[#A0A0A0]">Project uploads</div>
                      <div className="col-span-4 text-[#555555] text-center">3 lifetime</div>
                      <div className="col-span-4 text-white text-center flex items-center justify-center gap-1">
                        5/mo <CheckCircle2 size={10} className="text-cyan-400" />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-4 text-[#A0A0A0]">Saved profiles</div>
                      <div className="col-span-4 text-[#555555] text-center">Not available</div>
                      <div className="col-span-4 text-white text-center flex items-center justify-center gap-1">
                        Unlimited <CheckCircle2 size={10} className="text-cyan-400" />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-4 text-[#A0A0A0]">Search priority</div>
                      <div className="col-span-4 text-[#555555] text-center">Standard</div>
                      <div className="col-span-4 text-white text-center flex items-center justify-center gap-1">
                        Top results <CheckCircle2 size={10} className="text-cyan-400" />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 items-center">
                      <div className="col-span-4 text-[#A0A0A0]">Verified badge</div>
                      <div className="col-span-4 text-[#555555] text-center">—</div>
                      <div className="col-span-4 text-white text-center flex items-center justify-center gap-1">
                        Yes <CheckCircle2 size={10} className="text-cyan-400" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pricing & CTA */}
                <div className="flex flex-col items-center">
                  <div className="mb-4 text-center">
                    <span className="font-lexend font-bold text-[32px] sm:text-[36px] text-[#7B2FFF] leading-none tracking-tight">
                      ₹199
                    </span>
                    <span className="font-lexend text-[16px] text-[#7B2FFF]/80">/mo</span>
                    <p className="font-mona text-[11px] text-[#555555] mt-0.5">Cancel anytime</p>
                  </div>

                  <button
                    onClick={handleGetPro}
                    disabled={isLoading}
                    className="w-full h-[44px] relative group rounded-lg font-lexend font-medium text-[13px] text-white flex items-center justify-center overflow-hidden transition-transform active:scale-[0.98]"
                    style={{
                      background: 'linear-gradient(90deg, #7B2FFF, #9D5BFF)',
                      boxShadow: '0 0 20px rgba(123, 47, 255, 0.4)',
                    }}
                  >
                    <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                    {isLoading ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      '🚀 Get Pro — ₹199/month'
                    )}
                  </button>

                  <button
                    onClick={handleDismiss}
                    disabled={isLoading}
                    className="mt-3 font-mona text-[11px] text-[#555555] hover:text-[#A0A0A0] transition-colors"
                  >
                    Continue with Free Tier
                  </button>

                  <p className="mt-3 font-mona text-[10px] text-[#444444] text-center">
                    30-day money-back guarantee
                  </p>
                </div>
              </div>
            )}
            </BorderGlow>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )

  return createPortal(content, document.body)
}

