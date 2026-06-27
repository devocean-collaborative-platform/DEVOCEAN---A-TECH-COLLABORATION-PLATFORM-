'use client'

import React, { useState } from 'react'
import { Lock, Loader2 } from 'lucide-react'
interface WorkspaceBlockedBannerProps {
  workspaceId: string
  status: string
  userRole?: 'owner' | 'admin' | 'member' | 'client'
  onRenew?: () => void
}

export default function WorkspaceBlockedBanner({ workspaceId, status, userRole, onRenew }: WorkspaceBlockedBannerProps) {
  if (status !== 'blocked' && status !== 'cancelled') {
    return null
  }

  const isCancelled = status === 'cancelled';
  const bgColor = isCancelled ? 'bg-[rgba(234,179,8,0.08)]' : 'bg-[rgba(239,68,68,0.08)]'
  const borderColor = isCancelled ? 'border-[rgba(234,179,8,0.30)]' : 'border-[rgba(239,68,68,0.30)]'
  const iconColor = isCancelled ? 'text-yellow-500' : 'text-red-500'

  return (
    <div className={`w-full ${bgColor} border-b-2 ${borderColor} px-4 py-3 flex items-center justify-between`}>
      <div className="flex items-center gap-4">
        <Lock className={`w-[18px] h-[18px] ${iconColor} shrink-0`} />
        <div className="flex flex-col">
          <span className="font-mona text-[14px] text-white font-semibold">
            {isCancelled ? 'Workspace subscription cancelled' : 'Workspace suspended — subscription expired'}
          </span>
          <span className="font-mona text-[12px] text-[#A0A0A0]">
            {isCancelled ? 'Automatic payment stopped. Upgrade the team (Owner & Admin only; others blocked).' : 'All data is viewable. Pay to restore full access.'}
          </span>
        </div>
      </div>
      
      {(userRole === 'owner' || userRole === 'admin') && (
        <button
          onClick={onRenew}
          className="flex items-center justify-center gap-2 bg-brand-purple hover:bg-brand-purple/90 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors shadow-lg active:scale-95"
        >
          Renew — ₹399/month
        </button>
      )}
    </div>
  )
}
