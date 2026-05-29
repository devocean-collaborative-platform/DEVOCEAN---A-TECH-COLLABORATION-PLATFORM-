'use client'

import React, { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Sparkles, CheckCircle2, X, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRazorpay } from '@/hooks/useRazorpay'
import { useAuth } from '@/hooks/useAuth'
import { toast } from 'sonner'
import BorderGlow from '@/components/ui/BorderGlow'

interface UpgradePromptPopupProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  featureName?: string
}

export default function UpgradePromptPopup({ open, onOpenChange, featureName }: UpgradePromptPopupProps) {
  const [isUpgrading, setIsUpgrading] = useState(false)
  const { displayRazorpay } = useRazorpay()
  const { refetchProfile } = useAuth()

  const handleUpgrade = async () => {
    try {
      setIsUpgrading(true)
      const res = await fetch('/api/payments/create-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_key: 'developer_pro' })
      })

      const data = await res.json()
      
      if (!res.ok) throw new Error(data.error || 'Failed to initialize payment')

      displayRazorpay({
        subscription_id: data.subscription_id,
        name: 'DEVOCEAN',
        description: 'Developer Pro Subscription',
        handler: async function () {
          toast.success('Payment successful! Upgrading your account...')
          setTimeout(() => {
            refetchProfile()
            toast.success('Welcome to Developer Pro!')
            onOpenChange(false)
          }, 3000)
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
      setIsUpgrading(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[999] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed left-[50%] top-[50%] z-[1000] grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border border-white/10 bg-[#0a0a0a] p-0 shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-2xl overflow-hidden">
          
          <div className="relative p-6 md:p-8">
            <div className="absolute inset-0 bg-gradient-to-br from-brand-purple/10 to-transparent pointer-events-none" />
            
            <Dialog.Close className="absolute right-4 top-4 p-2 rounded-full hover:bg-white/10 transition-colors">
              <X className="w-5 h-5 text-white/50" />
            </Dialog.Close>

            <div className="flex justify-center mb-6">
              <div className="w-16 h-16 rounded-2xl bg-brand-purple/20 border border-brand-purple/30 flex items-center justify-center relative">
                <BorderGlow glowColor="40 80 80" colors={['#8B5CF6', '#f472b6', '#38bdf8']}>
                  <></>
                </BorderGlow>
                <Sparkles className="w-8 h-8 text-brand-purple relative z-10" />
              </div>
            </div>

            <Dialog.Title className="text-2xl font-black text-center mb-2 font-lexend">
              Unlock Developer Pro
            </Dialog.Title>
            
            <Dialog.Description className="text-center text-white/60 mb-8">
              {featureName 
                ? `You need Developer Pro to access ${featureName}. Upgrade now to unlock all premium features.`
                : 'Take your development career to the next level with our premium tools and priority access.'}
            </Dialog.Description>

            <div className="space-y-4 mb-8 bg-white/5 rounded-xl p-5 border border-white/5">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-brand-purple shrink-0" />
                <span className="text-sm font-medium">Unlimited Project Uploads & Proposals</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-brand-purple shrink-0" />
                <span className="text-sm font-medium">Direct 1:1 Messaging with Clients</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-brand-purple shrink-0" />
                <span className="text-sm font-medium">Priority Placement in Search Results</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-brand-purple shrink-0" />
                <span className="text-sm font-medium">Exclusive Verified Badge & Save Profiles</span>
              </div>
            </div>

            <button
              onClick={handleUpgrade}
              disabled={isUpgrading}
              className="w-full h-12 rounded-xl bg-white text-black font-bold flex items-center justify-center gap-2 hover:bg-gray-200 transition-all active:scale-[0.98] shadow-[0_0_20px_rgba(255,255,255,0.1)] relative overflow-hidden group"
            >
              {isUpgrading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                  Upgrade for ₹99/month
                </>
              )}
            </button>
            <p className="text-center text-xs text-white/40 mt-4">
              Cancel anytime. Billed automatically every month.
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
