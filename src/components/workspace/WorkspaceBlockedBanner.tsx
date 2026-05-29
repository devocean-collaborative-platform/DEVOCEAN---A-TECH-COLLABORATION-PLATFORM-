'use client'

import React, { useState } from 'react'
import { Lock, Loader2 } from 'lucide-react'
import { useRazorpay } from '@/hooks/useRazorpay'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface WorkspaceBlockedBannerProps {
  workspaceId: string
  status: string
  userRole?: 'owner' | 'admin' | 'member' | 'client'
}

export default function WorkspaceBlockedBanner({ workspaceId, status, userRole }: WorkspaceBlockedBannerProps) {
  const [isRenewing, setIsRenewing] = useState(false)
  const { displayRazorpay } = useRazorpay()
  const router = useRouter()

  if (status !== 'blocked') {
    return null
  }

  const handleRenew = async () => {
    try {
      setIsRenewing(true)
      const res = await fetch('/api/payments/workspace/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: workspaceId, payment_mode: 'automatic' })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Failed to initialize payment')

      displayRazorpay({
        subscription_id: data.subscription_id,
        name: 'DEVOCEAN',
        description: 'Workspace Plan Renewal',
        handler: async function (response: any) {
          toast.success('Payment successful! Verifying...')
          
          const verifyRes = await fetch('/api/payments/workspace/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              workspace_id: workspaceId,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_subscription_id: response.razorpay_subscription_id,
              razorpay_signature: response.razorpay_signature,
            })
          })
          
          if (verifyRes.ok) {
            toast.success('Workspace restored successfully!')
            router.refresh()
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
    } catch (err: any) {
      toast.error(err.message || 'Failed to renew subscription')
    } finally {
      setIsRenewing(false)
    }
  }

  return (
    <div className="w-full bg-[rgba(239,68,68,0.08)] border-b-2 border-[rgba(239,68,68,0.30)] px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <Lock className="w-[18px] h-[18px] text-red-500 shrink-0" />
        <div className="flex flex-col">
          <span className="font-mona text-[14px] text-white font-semibold">
            Workspace suspended — subscription expired
          </span>
          <span className="font-mona text-[12px] text-[#A0A0A0]">
            All data is viewable. Pay to restore full access.
          </span>
        </div>
      </div>
      
      {(userRole === 'owner' || userRole === 'admin') && (
        <button
          onClick={handleRenew}
          disabled={isRenewing}
          className="flex items-center justify-center gap-2 bg-brand-purple hover:bg-brand-purple/90 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isRenewing && <Loader2 className="w-4 h-4 animate-spin" />}
          Renew — ₹399/month
        </button>
      )}
    </div>
  )
}
