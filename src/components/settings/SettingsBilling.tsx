'use client'

import { useState } from 'react'
import { CheckCircle2, XCircle, CreditCard, Sparkles, Loader2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { ShinyCard } from '@/components/ui/ShinyCard'
import BorderGlow from '@/components/ui/BorderGlow'
import { useRazorpay } from '@/hooks/useRazorpay'
import { useAuth } from '@/hooks/useAuth'

export default function SettingsBilling({ subscription }: { subscription: any }) {
  const [isCancelling, setIsCancelling] = useState(false)
  const [hasCancelled, setHasCancelled] = useState(false)
  const [isUpgrading, setIsUpgrading] = useState(false)
  const router = useRouter()
  const { displayRazorpay } = useRazorpay()
  const { profile, refetchProfile } = useAuth()
  
  const subscribe = async () => {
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
        handler: async function (response) {
          toast.success('Payment successful! Upgrading your account...')
          // We don't verify here directly, the webhook does it.
          // Just poll or refetch profile after a few seconds.
          setTimeout(() => {
            refetchProfile()
            toast.success('Welcome to Developer Pro!')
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

  // isPro: active sub exists AND it's not cancelled (they keep Pro features till end of cycle though)
  const isCancelledSub = subscription?.status === 'cancelled' || hasCancelled
  const isPro = profile?.developer_plan === 'developer_pro' || subscription?.plan_key === 'developer_pro'

  const handleCancelClick = async () => {
    if (!confirm('Are you sure you want to cancel your Pro membership? You will lose access at the end of your billing cycle.')) {
      return
    }
    
    try {
      setIsCancelling(true)
      const res = await fetch('/api/payments/cancel-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_key: 'developer_pro' })
      })
      const data = await res.json()
      
      if (!res.ok) throw new Error(data.error || 'Cancellation failed')
      
      toast.success('Subscription cancelled successfully.')
      setHasCancelled(true)
      refetchProfile()
    } catch (error: any) {
      toast.error(error.message || 'Cancellation failed')
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in zoom-in-95 duration-300">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
          <CreditCard className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Billing & Plan</h2>
          <p className="text-muted-foreground text-sm">Manage your subscription and payment methods</p>
        </div>
      </div>

      <div className="grid gap-6">
        {/* Current Plan Overview */}
        <div className="p-1 rounded-2xl bg-gradient-to-br from-white/5 to-transparent">
          <ShinyCard className="p-4 md:p-8 rounded-xl bg-[#0a0a0a] border border-white/10 overflow-hidden relative group">
            {/* Subtle glow effect */}
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-white/50">Current Plan</h3>
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-black font-lexend text-white">
                    {isPro ? 'DEVOCEAN Pro' : 'DEVOCEAN Free'}
                  </span>
                  {isPro && (
                    <span className="px-2.5 py-0.5 rounded-full bg-green-500/20 text-green-400 text-xs font-bold border border-green-500/30 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3 h-3" /> Active
                    </span>
                  )}
                  {subscription.status === 'cancelled' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-400 text-xs font-bold border border-red-500/30 flex items-center gap-1.5">
                      <XCircle className="w-3 h-3" /> Cancelled
                    </span>
                  )}
                </div>
                <p className="text-white/60 text-sm mt-2">
                  {isPro 
                    ? 'You have full Developer Pro access. Your benefits are active and listed below.' 
                    : 'You are on the free plan. Upgrade to unlock the full DEVOCEAN experience.'}
                </p>
              </div>

              <div className="shrink-0 flex flex-col items-end gap-3 w-full md:w-auto">
                {!isPro ? (
                  <button
                    onClick={subscribe}
                    disabled={isUpgrading}
                    className="w-full md:w-auto px-6 py-2.5 rounded-xl bg-white text-black font-bold font-lexend hover:bg-gray-200 transition-all active:scale-[0.98] shadow-[0_0_20px_rgba(255,255,255,0.2)] flex items-center justify-center gap-2 text-sm"
                  >
                    {isUpgrading ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <Sparkles className="w-4 h-4 shrink-0" />}
                    <span>Upgrade to Pro &mdash; &#8377;99/mo</span>
                  </button>
                ) : isCancelledSub ? (
                  <div className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-green-500/10 border border-green-500/20 flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                    <span className="text-green-500 font-bold text-xs leading-tight text-center">
                      Pro cancelled &mdash; active till cycle ends
                    </span>
                  </div>
                ) : (
                  <button
                    onClick={handleCancelClick}
                    disabled={isCancelling}
                    className="w-full md:w-auto px-6 py-2.5 rounded-xl bg-red-500/10 text-red-500 font-bold border border-red-500/20 hover:bg-red-500/20 transition-all flex items-center justify-center gap-2 text-sm"
                  >
                    {isCancelling ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                    <span>Cancel Pro Membership</span>
                  </button>
                )}
              </div>
            </div>
            
            {/* Features Grid — always visible, dimmed for free users */}
            <div className="mt-8 pt-8 border-t border-white/5 grid sm:grid-cols-2 gap-4 relative z-10">
              {[
                { label: 'Priority placement in developer search results', pro: true },
                { label: 'Direct Messaging (DM) to any developer', pro: true },
                { label: 'Save / bookmark developer profiles with notes', pro: true },
                { label: 'Submit unlimited collaboration proposals', pro: true },
                { label: 'Exclusive Verified Pro Badge on your profile', pro: true },
                { label: 'Up to 5 project uploads per month', pro: true },
              ].map(({ label }) => (
                <div key={label} className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isPro ? 'bg-white/5' : 'bg-white/[0.02]'}`}>
                    <CheckCircle2 className={`w-4 h-4 ${isPro ? 'text-[#00F5FF]' : 'text-white/20'}`} />
                  </div>
                  <span className={`text-sm ${isPro ? 'text-white/80' : 'text-white/30'}`}>{label}</span>
                </div>
              ))}
            </div>
            
            {/* If Pro -> Show Billing Details */}
            {isPro && (
              <div className="mt-8 pt-6 border-t border-white/5 relative z-10">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                  <div>
                    <span className="text-[11px] font-lexend text-white/40 uppercase tracking-widest block mb-1">Billing Amount</span>
                    <span className="text-sm font-medium text-white">₹99.00 INR<span className="text-white/40">/month</span></span>
                  </div>
                  <div>
                    <span className="text-[11px] font-lexend text-white/40 uppercase tracking-widest block mb-1">Status</span>
                    <span className={`text-sm font-medium capitalize ${isCancelledSub ? 'text-orange-400' : 'text-green-400'}`}>
                      {isCancelledSub ? 'Cancelled (active till cycle end)' : 'Auto-renewing'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] font-lexend text-white/40 uppercase tracking-widest block mb-1">Subscription ID</span>
                    <span className="text-sm font-medium text-white/80 font-mono truncate">{subscription.razorpay_subscription_id}</span>
                  </div>
                </div>
                <p className="text-xs text-white/40 mt-6 bg-white/5 p-3 rounded-lg border border-white/5">
                  Cancellation will demote your account to the Free tier at the end of your billing cycle. If you have exceeded limits as a Pro user, your posts and collaborations remain active, but you won't be able to initiate new ones until the next monthly cycle.
                </p>
              </div>
            )}
            
          </ShinyCard>
        </div>
        
      </div>
    </div>
  )
}

