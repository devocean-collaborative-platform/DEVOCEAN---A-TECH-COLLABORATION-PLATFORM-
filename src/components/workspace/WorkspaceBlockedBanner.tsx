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
  if (status !== 'blocked') {
    return null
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
          onClick={onRenew}
          className="flex items-center justify-center gap-2 bg-brand-purple hover:bg-brand-purple/90 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors shadow-lg active:scale-95"
        >
          Renew — ₹399/month
        </button>
      )}
    </div>
  )
}
