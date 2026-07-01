'use client'

import React from 'react'
import { AlertTriangle, X, CreditCard } from 'lucide-react'

interface WorkspaceWarningFlickerProps {
  workspaceId: string
  billingCycleEnd: Date | string
  paymentMode: 'manual' | 'automatic'
  onDismiss: () => void
  onPayNow: () => void
  userRole?: 'owner' | 'admin' | 'member' | 'client'
}

/**
 * WorkspaceWarningFlicker
 *
 * MANUAL payment mode only:
 * - Shown from 7 days before billing_cycle_end until the cycle ends
 * - After billing_cycle_end + 5 days: this banner is no longer shown
 *   (the workspace is fully locked by that point via WorkspaceViewManager)
 * - Only owners and admins see this banner
 */
export default function WorkspaceWarningFlicker({
  workspaceId,
  billingCycleEnd,
  paymentMode,
  onDismiss,
  onPayNow,
  userRole,
}: WorkspaceWarningFlickerProps) {
  // Only for manual payment mode
  if (paymentMode !== 'manual') return null

  // Only owner and admin see this
  if (userRole !== 'owner' && userRole !== 'admin') return null

  const cycleEndTime = new Date(billingCycleEnd).getTime()
  const now = Date.now()
  const msLeft = cycleEndTime - now
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24))

  // Show only within the 7-day window before cycle end
  // (After cycle end the workspace lock takes over)
  if (daysLeft > 7 || daysLeft < 0) return null

  const urgencyColor = daysLeft <= 2 ? 'amber-600' : 'amber-500'
  const borderAlpha = daysLeft <= 2 ? '0.35' : '0.20'

  const dayLabel = daysLeft === 0
    ? 'today'
    : daysLeft === 1
    ? 'tomorrow'
    : `in ${daysLeft} day${daysLeft > 1 ? 's' : ''}`

  return (
    <div
      style={{ borderTopColor: `rgba(245, 158, 11, ${borderAlpha})` }}
      className="w-full bg-amber-500/[0.07] border-t px-4 py-2.5 flex items-center justify-between gap-4 animate-[warningFlicker_2s_ease-in-out_infinite]"
    >
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes warningFlicker {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.65; }
        }
      `}} />

      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle className="w-[14px] h-[14px] text-amber-500 shrink-0" />
        <span className="text-amber-400 text-[12px] font-semibold font-mona truncate">
          {daysLeft === 0
            ? '⚠️ Manual payment due today — pay now to keep workspace active'
            : `⚠️ Workspace subscription renews ${dayLabel} — pay manually to keep access`}
        </span>
        <span className="text-red-400 text-[12px] font-bold shrink-0 animate-pulse">
          ({daysLeft === 0 ? 'Ends Today' : `${daysLeft} Days Left`} - Renew!)
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onPayNow() }}
          className="text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-black px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5"
        >
          <CreditCard className="w-3 h-3" />
          Pay Now ₹399
        </button>
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDismiss() }}
          className="p-1 hover:bg-white/10 rounded-full text-white/40 hover:text-white transition-colors"
          title="Dismiss"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
