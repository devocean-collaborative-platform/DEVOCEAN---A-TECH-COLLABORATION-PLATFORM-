'use client'

import React, { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, CheckCircle2, Loader2, Zap, Clock } from 'lucide-react'
import { useRazorpay } from '@/hooks/useRazorpay'
import { useAuth } from '@/hooks/useAuth'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

export type ProTriggerType = 
  | 'direct_message' 
  | 'save_profile' 
  | 'project_limit' 
  | 'proposal_limit' 
  | 'github_sync' 
  | 'general'

interface DeveloperProUpgradeModalProps {
  isOpen: boolean
  onClose: () => void
  trigger: ProTriggerType
}

const getHeaderForTrigger = (trigger: ProTriggerType) => {
  switch (trigger) {
    case 'direct_message': return "🔒 Direct messaging is a Pro feature"
    case 'save_profile': return "🔒 Save profiles with Pro"
    case 'project_limit': return "📁 You've used 2 free project slots this month"
    case 'proposal_limit': return "📝 You've used 10 free proposal slots this month"
    case 'github_sync': return "🔗 GitHub sync requires Pro"
    case 'general':
    default:
      return "⚡ Upgrade to Developer Pro"
  }
}

export default function DeveloperProUpgradeModal({ isOpen, onClose, trigger }: DeveloperProUpgradeModalProps) {
  const [isUpgradingAuto, setIsUpgradingAuto] = useState(false)
  const [isUpgradingManual, setIsUpgradingManual] = useState(false)
  const { displayRazorpay } = useRazorpay()
  const { refetchProfile } = useAuth()
  const router = useRouter()

  const isUpgrading = isUpgradingAuto || isUpgradingManual

  const handleUpgradeAuto = async () => {
    try {
      setIsUpgradingAuto(true)
      const res = await fetch('/api/payments/developer-pro/subscribe', {
        method: 'POST',
      })

      const data = await res.json()
      
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to initialize payment')

      displayRazorpay({
        subscription_id: data.subscription_id,
        name: 'DEVOCEAN',
        description: 'Developer Pro Subscription (Auto-Renew)',
        handler: async function (response: any) {
          toast.success('Payment successful! Upgrading your account...')
          setTimeout(() => {
            refetchProfile()
            toast.success('Welcome to Developer Pro!')
            router.refresh()
            onClose()
          }, 2000)
        },
        prefill: {
          name: data.user_name,
          email: data.user_email,
        },
        theme: {
          color: '#8B5CF6'
        }
      })

    } catch (error: any) {
      toast.error(error.message || 'Something went wrong')
    } finally {
      setIsUpgradingAuto(false)
    }
  }

  const handleUpgradeManual = async () => {
    try {
      setIsUpgradingManual(true)
      const res = await fetch('/api/payments/developer-pro/manual-checkout', {
        method: 'POST',
      })

      const data = await res.json()
      
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to initialize payment')

      displayRazorpay({
        // @ts-expect-error order_id is required for manual checkout
        order_id: data.order_id,
        name: 'DEVOCEAN',
        description: 'Developer Pro (1-Month Pass)',
        handler: async function (response: any) {
          toast.success('Payment successful! Verifying...')
          
          try {
            const verifyRes = await fetch('/api/payments/developer-pro/manual-verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
              }),
            })
            
            if (!verifyRes.ok) {
              const verifyData = await verifyRes.json()
              throw new Error(verifyData.message || 'Verification failed')
            }
            
            refetchProfile()
            toast.success('Welcome to Developer Pro!')
            router.refresh()
            onClose()
          } catch (verifyErr: any) {
            toast.error(verifyErr.message || 'Verification failed. Please contact support.')
          }
        },
        prefill: {
          name: data.user_name,
          email: data.user_email,
        },
        theme: {
          color: '#8B5CF6'
        }
      })

    } catch (error: any) {
      toast.error(error.message || 'Something went wrong')
    } finally {
      setIsUpgradingManual(false)
    }
  }

  const headerText = getHeaderForTrigger(trigger)

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[999]"
          />
          <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center p-4 pointer-events-none">
            <motion.div
              initial={{ y: '100%', opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: '100%', opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="w-full max-w-lg bg-[#0a0a0a] border border-white/10 sm:rounded-2xl rounded-t-2xl sm:rounded-b-2xl pointer-events-auto overflow-hidden shadow-2xl relative max-h-[90vh] overflow-y-auto"
            >
              {/* Header bg glow */}
              <div className="absolute top-0 inset-x-0 h-40 bg-gradient-to-b from-brand-purple/20 to-transparent pointer-events-none" />

              <div className="p-6 md:p-8 relative">
                <button
                  onClick={onClose}
                  className="absolute right-4 top-4 p-2 rounded-full hover:bg-white/10 transition-colors text-white/50 hover:text-white z-10"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="text-center mb-8 mt-2">
                  <h2 className="text-xl md:text-2xl font-bold font-mona text-white/90 mb-4">
                    {headerText}
                  </h2>
                  <div className="flex flex-col items-center gap-1">
                    <span className="font-lexend font-bold text-4xl md:text-[48px] text-brand-purple leading-tight drop-shadow-[0_0_15px_rgba(139,92,246,0.3)]">
                      ₹99 <span className="text-2xl text-brand-purple/80">/ month</span>
                    </span>
                    <span className="text-white/40 italic font-mona text-sm mt-1">
                      Less than a cup of coffee
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-4 mb-6">
                  <FeatureItem text="Direct message any developer" />
                  <FeatureItem text="Unlimited project uploads" />
                  <FeatureItem text="Unlimited proposal submissions" />
                  <FeatureItem text="Priority in search results" />
                  <FeatureItem text="Verified badge on profile" />
                  <FeatureItem text="GitHub sync (repos, stars)" />
                  <FeatureItem text="Save unlimited profiles" />
                  <FeatureItem text="All future Pro features" />
                </div>

                <div className="bg-white/[0.03] rounded-xl p-4 mb-8 border border-white/5 text-center">
                  <p className="font-mona text-[12px] leading-relaxed text-[#555555]">
                    You keep forever: unlimited workspace membership, unlimited opinions, free profile setup.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  <button
                    onClick={handleUpgradeAuto}
                    disabled={isUpgrading}
                    className="w-full h-12 rounded-xl bg-brand-purple hover:bg-brand-purple/90 text-white font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-[0_0_20px_rgba(139,92,246,0.2)] disabled:opacity-70 disabled:cursor-not-allowed group relative overflow-hidden"
                  >
                    {isUpgradingAuto ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Zap className="w-5 h-5 fill-white group-hover:scale-110 transition-transform" />
                        Subscribe (Auto-Renew)
                      </>
                    )}
                  </button>
                  
                  <button
                    onClick={handleUpgradeManual}
                    disabled={isUpgrading}
                    className="w-full h-12 rounded-xl bg-[#111] hover:bg-[#1a1a1a] border border-white/10 text-white font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-[0_0_20px_rgba(0,0,0,0.5)] disabled:opacity-70 disabled:cursor-not-allowed group relative overflow-hidden"
                  >
                    {isUpgradingManual ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <>
                        <Clock className="w-5 h-5 text-gray-400 group-hover:text-white transition-colors" />
                        Pay Once Manually (1 Month)
                      </>
                    )}
                  </button>

                  <button
                    onClick={onClose}
                    disabled={isUpgrading}
                    className="w-full h-10 mt-2 flex items-center justify-center text-sm font-medium text-white/40 hover:text-white/70 transition-colors rounded-lg"
                  >
                    Maybe later
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  )
}

function FeatureItem({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <CheckCircle2 className="w-[18px] h-[18px] text-brand-purple shrink-0 mt-0.5" />
      <span className="text-sm font-medium text-white/80 leading-snug">{text}</span>
    </div>
  )
}
