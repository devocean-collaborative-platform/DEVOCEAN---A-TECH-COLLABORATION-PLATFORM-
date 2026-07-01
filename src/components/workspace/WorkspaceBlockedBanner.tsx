'use client'

import React from 'react'
import { AlertTriangle, Lock, Sparkles } from 'lucide-react'

interface WorkspaceBlockedBannerProps {
  workspaceId: string
  status: string | null
  billingCycleEnd?: string | null
  userRole?: 'owner' | 'admin' | 'member' | 'client'
  onRenew?: () => void
  daysUntilRenewal?: number | null
}

/**
 * WorkspaceBlockedBanner
 *
 * Shown in two distinct states:
 *
 * 1. status === 'cancelled' AND billing cycle has NOT ended yet:
 *    → Yellow warning: "Subscription cancelled — access continues until <date>"
 *    → Owner can click "Renew" to resubscribe
 *    → All inputs remain fully functional
 *
 * 2. status === 'blocked' OR ('cancelled' AND cycle ended):
 *    → Red error: "Workspace suspended — subscription expired"
 *    → All inputs are disabled/hidden by WorkspaceViewManager
 */
export default function WorkspaceBlockedBanner({
  workspaceId,
  status,
  billingCycleEnd,
  userRole,
  onRenew,
  daysUntilRenewal,
}: WorkspaceBlockedBannerProps) {
  if (status !== 'blocked' && status !== 'cancelled') {
    return null
  }

  const isCancelled = status === 'cancelled'

  const accessUntil = billingCycleEnd
    ? new Date(billingCycleEnd).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null

  if (isCancelled) {
    // Yellow pulsing warning — automatic renewal stopped, still inside cycle
    return (
      <div className="w-full bg-[rgba(234,179,8,0.07)] border-b border-[rgba(234,179,8,0.25)] px-4 py-3 flex items-center justify-between gap-4 animate-[cancelledPulse_3s_ease-in-out_infinite]">
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes cancelledPulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.75; }
          }
        `}} />

        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0 w-7 h-7 rounded-full bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center">
            <AlertTriangle className="w-4 h-4 text-yellow-400" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-mona text-[13px] text-yellow-300 font-bold truncate">
              ₹399 · Subscription cancelled — auto-renewal stopped
            </span>
            <span className="font-mona text-[11px] text-yellow-400/70">
              {accessUntil
                ? `Workspace stays fully active until ${accessUntil}. `
                : 'Workspace stays active until end of current billing cycle. '}
              
              {typeof daysUntilRenewal === 'number' && daysUntilRenewal >= 0 && (
                <span className="text-red-400 font-bold ml-1 animate-pulse">
                  ({daysUntilRenewal === 0 ? 'Ends Today' : `${daysUntilRenewal} Days Left`} - Renew!)
                </span>
              )}
            </span>
          </div>
        </div>

        {(userRole === 'owner' || userRole === 'admin') && onRenew && (
          <button
            onClick={onRenew}
            className="shrink-0 flex items-center justify-center gap-1.5 bg-yellow-500 hover:bg-yellow-400 text-black text-[12px] font-bold px-3 py-1.5 rounded-lg transition-colors shadow-lg active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Renew — ₹399
          </button>
        )}
      </div>
    )
  }

  // Red blocked banner — subscription fully expired
  return (
    <div className="w-full bg-[rgba(239,68,68,0.08)] border-b border-[rgba(239,68,68,0.30)] px-4 py-3 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="shrink-0 w-7 h-7 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center">
          <Lock className="w-4 h-4 text-red-400" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="font-mona text-[13px] text-white font-bold truncate">
            Workspace suspended — subscription expired
          </span>
          <span className="font-mona text-[11px] text-[#A0A0A0]">
            All data is viewable. Pay to restore full access.
          </span>
        </div>
      </div>

      {(userRole === 'owner' || userRole === 'admin') && onRenew && (
        <button
          onClick={onRenew}
          className="shrink-0 flex items-center justify-center gap-1.5 bg-brand-purple hover:bg-brand-purple/90 text-white text-[12px] font-bold px-3 py-1.5 rounded-lg transition-colors shadow-lg active:scale-95"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Renew — ₹399
        </button>
      )}
    </div>
  )
}
