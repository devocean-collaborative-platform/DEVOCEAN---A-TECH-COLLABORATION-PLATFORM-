'use client'

import React, { useState } from 'react'
import { Check, Loader2, Info } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils/cn'
import { FreeWelcomePopup } from '@/components/subscription/FreeWelcomePopup'
import { motion } from 'framer-motion'
import { useRazorpay } from '@/hooks/useRazorpay'
import { toast } from 'sonner'
import WorkspacePlanModal from '@/components/subscription/WorkspacePlanModal'

interface PlanFeature {
  text: string
  tooltip?: string
}

interface Plan {
  name: string
  price: string
  features: PlanFeature[]
  isPrimary: boolean
  isCurrentPlan: boolean
  onClick: () => void
  buttonText: string
  loading: boolean
}

export function PricingSection() {
  const router = useRouter()
  const { isLoaded, isSignedIn } = useAuth()
  const [showFreeWelcome, setShowFreeWelcome] = useState(false)
  const [isUpgradingDevPro, setIsUpgradingDevPro] = useState(false)
  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false)
  const { displayRazorpay } = useRazorpay()

  // Fetch full user profile to check role
  const { data: userProfile } = useQuery({
    queryKey: ['user-me'],
    queryFn: async () => {
      const res = await fetch('/api/users/me')
      if (!res.ok) throw new Error('Failed to fetch user')
      return res.json()
    },
    enabled: isLoaded && isSignedIn
  })

  const user = userProfile?.data
  // Default to developer if not logged in or no role set
  const isClient = user?.user_role === 'client'

  const handleDevProSubscribe = async () => {
    if (!isSignedIn) {
      router.push('/sign-in')
      return
    }

    try {
      setIsUpgradingDevPro(true)
      const res = await fetch('/api/payments/developer-pro/subscribe', {
        method: 'POST',
      })

      const data = await res.json()
      
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to initialize payment')

      displayRazorpay({
        subscription_id: data.subscription_id,
        name: 'DEVOCEAN',
        description: 'Developer Pro Subscription',
        handler: async function () {
          toast.success('Payment successful! Upgrading your account...')
          setTimeout(() => {
            toast.success('Welcome to Developer Pro!')
            router.refresh()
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
      setIsUpgradingDevPro(false)
    }
  }

  const handleWorkspaceAction = () => {
    if (!isSignedIn) {
      router.push('/sign-in')
      return
    }
    // Show Workspace Plan Modal directly
    setShowWorkspaceModal(true)
  }

  const freeFeatures = [
    { text: '2 project uploads / month' },
    { text: 'Unlimited opinions sharing' },
    { text: 'Unlimited team members' },
    { text: '10 proposal submissions / month' },
    { text: 'Follow unlimited developers' }
  ]

  const devProFeatures = [
    { text: 'Direct message any developer' },
    { text: 'Unlimited project uploads' },
    { text: 'Unlimited proposal submissions' },
    { text: 'Priority in search results' },
    { text: 'Verified badge on profile' },
    { text: 'GitHub sync (repos, stars)' },
    { text: 'Save unlimited profiles' }
  ]

  const workspaceFeatures = [
    { text: 'Unlimited team members' },
    { text: 'Encrypted team chat' },
    { text: 'Kanban task board', tooltip: 'VISUALIZE AND MANAGE YOUR TASKS EFFICIENTLY' },
    { text: 'GitHub activity feed', tooltip: 'VIEW REAL-TIME COMMIT HISTORY AND REPO UPDATES' },
    { text: '5GB file storage', tooltip: 'YOU CAN SHARE UPTO 5000 IMAGES OR FILE (NO VIDEOS SHARING) ETC' },
    { text: 'Resources & legal docs', tooltip: 'ACCESS PREMIUM TEMPLATES AND LEGAL FRAMEWORKS' },
    { text: '24/7 workspace access' }
  ]

  const clientPlans: Plan[] = [
    {
      name: 'Workspace Plan',
      price: '₹399/m',
      features: workspaceFeatures,
      isPrimary: true,
      isCurrentPlan: false,
      onClick: handleWorkspaceAction,
      buttonText: 'Get Workspace',
      loading: false
    }
  ]

  const developerPlans: Plan[] = [
    {
      name: 'Free Plan',
      price: 'Free',
      features: freeFeatures,
      isPrimary: false,
      isCurrentPlan: false,
      onClick: () => {
        if (!isSignedIn) router.push('/sign-in')
        else setShowFreeWelcome(true)
      },
      buttonText: 'Start Free',
      loading: false
    },
    {
      name: 'Developer Pro',
      price: '₹99/m',
      features: devProFeatures,
      isPrimary: user?.developer_plan !== 'developer_pro',
      isCurrentPlan: user?.developer_plan === 'developer_pro',
      onClick: () => {
        if (user?.developer_plan === 'developer_pro') return;
        handleDevProSubscribe()
      },
      buttonText: user?.developer_plan === 'developer_pro' ? 'Current Plan' : (isUpgradingDevPro ? 'Processing...' : 'Upgrade Now'),
      loading: isUpgradingDevPro
    },
    {
      name: 'Workspace Plan',
      price: '₹399/m',
      features: workspaceFeatures,
      isPrimary: false,
      isCurrentPlan: false,
      onClick: handleWorkspaceAction,
      buttonText: 'Get Workspace',
      loading: false
    }
  ]

  const plansToDisplay = isClient ? clientPlans : developerPlans

  return (
    <section className="w-full bg-[#050505] min-h-screen py-32 px-6 relative flex flex-col items-center justify-center overflow-hidden">
      {/* Background massive text */}
      <div className="absolute top-[2%] left-1/2 -translate-x-1/2 w-full text-center z-0 pointer-events-none select-none">
        <h1 className="text-[18vw] sm:text-[14vw] font-orbitron font-black bg-gradient-to-b from-white via-cyan-400 to-cyan-700 bg-clip-text text-transparent leading-none tracking-tighter opacity-80">
          Pricing
        </h1>
      </div>

      <div className="max-w-[1000px] w-full mx-auto relative z-10 mt-10 flex flex-col items-center">
        <div className={cn(
          "grid gap-8 w-full max-w-5xl",
          isClient ? "grid-cols-1 max-w-md mx-auto" : "grid-cols-1 md:grid-cols-3"
        )}>
          {plansToDisplay.map((plan, idx) => (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              key={plan.name}
              className={cn(
                "bg-transparent backdrop-blur-3xl border rounded-[32px] p-8 flex flex-col transition-colors shadow-2xl shadow-black/50",
                plan.isCurrentPlan ? "border-green-500/30 hover:border-green-500/50" : "border-white/10 hover:border-white/20"
              )}
            >
              <div className="mb-12">
                <p className="font-lexend text-zinc-400 text-sm mb-4 flex items-center flex-wrap gap-2">
                  {plan.name}
                  {plan.isCurrentPlan && (
                    <span className="text-[10px] text-green-400 bg-green-400/10 px-2 py-0.5 rounded-md border border-green-400/20 font-bold uppercase tracking-wider">
                      You are now Pro member
                    </span>
                  )}
                </p>
                <h3 className="font-lexend font-bold text-[36px] lg:text-[44px] bg-gradient-to-r from-white to-zinc-600 bg-clip-text text-transparent leading-none">
                  {plan.price}
                </h3>
              </div>

              <div className="flex-1 space-y-5 mb-12">
                {plan.features.map((feat, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <div className="w-5 h-5 rounded-full bg-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <div className="flex items-center gap-2 relative group/tooltip">
                      <span className="font-lexend text-zinc-400 text-[13px] leading-relaxed">{feat.text}</span>
                      {feat.tooltip && (
                        <>
                          <Info className="w-3.5 h-3.5 text-zinc-500 hover:text-zinc-300 cursor-help transition-colors shrink-0" />
                          <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-48 p-2 bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl text-[10px] font-mono text-zinc-300 text-center opacity-0 group-hover/tooltip:opacity-100 pointer-events-none transition-opacity z-50 uppercase">
                            {feat.tooltip}
                            <div className="absolute left-1/2 -translate-x-1/2 top-full border-4 border-transparent border-t-zinc-900"></div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button 
                onClick={plan.onClick}
                disabled={plan.loading || plan.isCurrentPlan}
                className={cn(
                  "w-full h-12 rounded-full font-lexend font-semibold text-sm transition-all flex items-center justify-center gap-2",
                  plan.isCurrentPlan 
                    ? "bg-green-500/10 text-green-400 border border-green-500/20 cursor-default"
                    : plan.isPrimary 
                      ? "bg-white text-black hover:bg-zinc-200 active:scale-[0.98]" 
                      : "bg-[#0B0B10] text-white border border-white/10 hover:bg-white/5 active:scale-[0.98]",
                  plan.loading ? "opacity-70 cursor-not-allowed" : ""
                )}
              >
                {plan.loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {plan.buttonText}
              </button>
            </motion.div>
          ))}
        </div>
      </div>

      <FreeWelcomePopup 
        isOpen={showFreeWelcome}
        onClose={() => setShowFreeWelcome(false)}
      />
      
      <WorkspacePlanModal 
        isOpen={showWorkspaceModal}
        onClose={() => setShowWorkspaceModal(false)}
      />
    </section>
  )
}

