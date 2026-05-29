'use client'

import React from 'react'
import { AlertTriangle, X } from 'lucide-react'

interface WorkspaceWarningFlickerProps {
  workspaceId: string
  billingCycleEnd: Date | string
  paymentMode: 'manual' | 'automatic'
  onDismiss: () => void
  onPayNow: () => void
  userRole?: 'owner' | 'admin' | 'member' | 'client'
}

export default function WorkspaceWarningFlicker({
  workspaceId,
  billingCycleEnd,
  paymentMode,
  onDismiss,
  onPayNow,
  userRole
}: WorkspaceWarningFlickerProps) {
  // Only owner and team_admin see this
  if (userRole !== 'owner' && userRole !== 'admin') {
    return null
  }

  if (paymentMode !== 'manual') {
    return null
  }

  // Calculate days left
  const daysLeft = Math.ceil((new Date(billingCycleEnd).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  
  if (daysLeft > 7 || daysLeft < 0) {
    return null
  }

  return (
    <div className="w-full bg-amber-500/10 border-t border-amber-500/20 px-4 py-2.5 flex items-center justify-between animate-[flicker_2s_ease-in-out_infinite]">
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes flicker {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
      `}} />
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-[14px] h-[14px] text-amber-500" />
        <span className="text-amber-500 text-sm font-medium">
          Workspace expires in {daysLeft} {daysLeft === 1 ? 'day' : 'days'} —
        </span>
      </div>
      <div className="flex items-center gap-3">
        <button 
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onPayNow(); }}
          className="text-xs font-bold bg-amber-500 hover:bg-amber-600 text-black px-3 py-1.5 rounded-md transition-colors"
        >
          Pay Now ₹399
        </button>
        <button 
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onPayNow(); }}
          className="text-xs font-medium bg-white/5 hover:bg-white/10 text-white px-3 py-1.5 rounded-md transition-colors border border-white/10"
        >
          Set Auto-pay
        </button>
        <button 
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDismiss(); }}
          className="p-1 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
