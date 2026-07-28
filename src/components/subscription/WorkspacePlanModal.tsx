'use client'

import React, { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, CheckCircle2, Loader2, AlertTriangle, Building2 } from 'lucide-react'
import { useRazorpay } from '@/hooks/useRazorpay'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface WorkspacePlanModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId?: string // Passed if upgrading an existing or newly created workspace
  onSuccess?: () => void
}

export default function WorkspacePlanModal({ isOpen, onClose, workspaceId, onSuccess }: WorkspacePlanModalProps) {
  const [isUpgrading, setIsUpgrading] = useState(false)
  const [paymentMode, setPaymentMode] = useState<'automatic' | 'manual'>('automatic')
  const [workspaceName, setWorkspaceName] = useState('')
  const { displayRazorpay } = useRazorpay()
  const router = useRouter()

  const handleActivate = async () => {
    try {
      setIsUpgrading(true)
      
      let finalWorkspaceId = workspaceId
      let workspaceData = undefined
      
      // If no workspaceId is provided, prepare workspace data instead of creating it
      if (!finalWorkspaceId) {
        if (!workspaceName.trim()) {
          toast.error('Please enter a workspace name')
          setIsUpgrading(false)
          return
        }
        workspaceData = {
          name: workspaceName.trim(), 
          description: 'Created during subscription',
          tech_domain: 'General',
          project_type: 'personal'
        }
      }

      const res = await fetch('/api/payments/workspace/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace_id: finalWorkspaceId,
          workspace_data: workspaceData,
          payment_mode: paymentMode
        })
      })

      const data = await res.json()
      
      if (!res.ok) throw new Error(data.message || data.error || 'Failed to initialize payment')

      displayRazorpay({
        subscription_id: data.subscription_id,
        name: 'DEVOCEAN',
        description: 'Workspace Plan Subscription',
        modal: {
          ondismiss: async function () {
            // Workspace is not created until successful payment, so no cleanup needed here
            console.log('Payment modal dismissed')
          }
        },
        handler: async function (response: any) {
          toast.success('Payment successful! Activating workspace...')
          
          const verifyRes = await fetch('/api/payments/workspace/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              workspace_id: finalWorkspaceId,
              workspace_data: workspaceData,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_subscription_id: response.razorpay_subscription_id,
              razorpay_signature: response.razorpay_signature,
            })
          })
          
          if (verifyRes.ok) {
            const verifyData = await verifyRes.json()
            toast.success('Workspace activated successfully!')
            if (onSuccess) onSuccess()
            // Redirect to the newly created/activated workspace
            router.push(`/active-team/${verifyData.workspace_id || finalWorkspaceId}`)
            router.refresh()
            onClose()
          } else {
            toast.error('Verification failed. Please contact support.')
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
      setIsUpgrading(false)
    }
  }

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
              className="w-full max-w-xl bg-[#0a0a0a] border border-white/10 sm:rounded-2xl rounded-t-2xl sm:rounded-b-2xl pointer-events-auto overflow-hidden shadow-2xl relative max-h-[90vh] overflow-y-auto flex flex-col"
              data-lenis-prevent="true"
            >
              <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-brand-purple/10 to-transparent pointer-events-none" />

              <div className="p-6 md:p-8 relative flex-1 flex flex-col">
                <button
                  onClick={onClose}
                  className="absolute right-4 top-4 p-2 rounded-full hover:bg-white/10 transition-colors text-white/50 hover:text-white z-10"
                >
                  <X className="w-5 h-5" />
                </button>

                <div className="flex flex-col items-center mb-6 mt-2">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 bg-brand-purple/10 border border-brand-purple/20 rounded-2xl flex items-center justify-center mb-3 sm:mb-4 text-brand-purple">
                    <Building2 className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-bold font-lexend text-white text-center">
                    Activate Workspace
                  </h2>
                  <div className="mt-1 sm:mt-2 text-lg sm:text-xl font-medium text-white/70">
                    ₹399<span className="text-sm sm:text-base text-white/40">/month</span>
                  </div>
                </div>

                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-4 sm:p-5 mb-8">
                  <p className="text-xs sm:text-sm font-semibold text-white/70 mb-4 uppercase tracking-wider">What you get:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4">
                    <FeatureItem text="Unlimited team members" />
                    <FeatureItem text="Encrypted team chat" />
                    <FeatureItem text="Kanban task board" />
                    <FeatureItem text="GitHub activity feed" />
                    <FeatureItem text="5GB file storage" />
                    <FeatureItem text="Resources & legal docs" />
                    <FeatureItem text="24/7 workspace access" />
                  </div>
                </div>

                {!workspaceId && (
                  <div className="mb-6 sm:mb-8">
                    <label className="block text-xs sm:text-sm font-semibold text-white/70 uppercase tracking-wider mb-2 sm:mb-3">
                      Workspace Name
                    </label>
                    <input 
                      type="text" 
                      placeholder="e.g. Acme Corp Tech Team" 
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      className="w-full bg-white/[0.03] border border-white/10 rounded-xl px-3 py-3 sm:px-4 sm:py-3.5 text-sm sm:text-base text-white placeholder-white/30 focus:outline-none focus:border-brand-purple focus:ring-1 focus:ring-brand-purple transition-all"
                    />
                  </div>
                )}

                <div className="space-y-4 mb-8">
                  <p className="text-xs sm:text-sm font-semibold text-white/70 uppercase tracking-wider">Payment mode</p>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label 
                      className={`relative flex items-start p-3 sm:p-4 cursor-pointer rounded-xl border transition-all ${
                        paymentMode === 'automatic' 
                        ? 'border-brand-purple bg-brand-purple/10 ring-1 ring-brand-purple/50' 
                        : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center h-5">
                        <input
                          type="radio"
                          name="payment_mode"
                          value="automatic"
                          checked={paymentMode === 'automatic'}
                          onChange={() => setPaymentMode('automatic')}
                          className="w-4 h-4 text-brand-purple bg-gray-800 border-gray-700 focus:ring-brand-purple focus:ring-offset-gray-900"
                        />
                      </div>
                      <div className="ml-3 flex flex-col">
                        <span className="text-sm font-semibold text-white">Automatic</span>
                        <span className="text-xs text-white/50 mt-1 leading-relaxed">Auto-renews monthly. Cancel anytime.</span>
                      </div>
                    </label>

                    <AnimatePresence>
                      {paymentMode === 'automatic' && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden col-span-1 sm:col-span-2"
                        >
                          <div className="bg-brand-purple/10 border border-brand-purple/20 rounded-lg p-3 mt-1 flex items-start gap-2.5">
                            <CheckCircle2 className="w-4 h-4 text-brand-purple shrink-0 mt-0.5" />
                            <p className="text-xs text-brand-purple/90 leading-relaxed font-medium">
                              Congratulations, you are ready to create your own workspace and you can anytime cancel your auto-renewal subscription.
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <label 
                      className={`relative flex items-start p-3 sm:p-4 cursor-pointer rounded-xl border transition-all ${
                        paymentMode === 'manual' 
                        ? 'border-brand-purple bg-brand-purple/10 ring-1 ring-brand-purple/50' 
                        : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center h-5">
                        <input
                          type="radio"
                          name="payment_mode"
                          value="manual"
                          checked={paymentMode === 'manual'}
                          onChange={() => setPaymentMode('manual')}
                          className="w-4 h-4 text-brand-purple bg-gray-800 border-gray-700 focus:ring-brand-purple focus:ring-offset-gray-900"
                        />
                      </div>
                      <div className="ml-3 flex flex-col">
                        <span className="text-sm font-semibold text-white">Manual</span>
                        <span className="text-xs text-white/50 mt-1 leading-relaxed">Pay manually each month. You'll be reminded 7 days before.</span>
                      </div>
                    </label>
                  </div>

                  <AnimatePresence>
                    {paymentMode === 'manual' && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3 mt-3 flex items-start gap-2.5">
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                          <p className="text-xs text-amber-500/90 leading-relaxed font-medium">
                            If the payment accidentally misses, the workspace will go into read-only mode, which will be fully restored after renewal of payment.
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="mt-auto">
                  <button
                    onClick={handleActivate}
                    disabled={isUpgrading}
                    className="w-full h-12 rounded-xl bg-white hover:bg-gray-200 text-black font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed group"
                  >
                    {isUpgrading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      'Activate Workspace — ₹399/month'
                    )}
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
    <div className="flex items-start gap-2 sm:gap-2.5">
      <CheckCircle2 className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-brand-purple shrink-0 mt-0.5" />
      <span className="text-xs sm:text-sm font-medium text-white/80 leading-snug">{text}</span>
    </div>
  )
}
