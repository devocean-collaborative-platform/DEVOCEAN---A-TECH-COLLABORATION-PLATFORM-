import React from 'react'
import { BadgeCheck } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface VerifiedBadgeProps {
  size?: 'sm' | 'md' | 'lg'
  showTooltip?: boolean
  tier?: string | null
  isAdmin?: boolean | null
  isVerified?: boolean | null
  className?: string
}

export function VerifiedBadge({
  size = 'md',
  showTooltip = true,
  tier,
  isAdmin,
  isVerified,
  className
}: VerifiedBadgeProps) {
  const isPro = tier === 'pro' || tier === 'enterprise'
  const showsBadge = isPro || !!isAdmin || !!isVerified

  if (!showsBadge) return null

  const sizeMap = {
    sm: 'w-[14px] h-[14px]',
    md: 'w-[18px] h-[18px]',
    lg: 'w-6 h-6'
  }

  // Admin always gets cyan badge with priority over pro (even if also pro)
  // Pro members get electric blue
  const isAdminBadge = !!isAdmin
  const colorClass = isAdminBadge
    ? 'text-[#00D4FF] drop-shadow-[0_0_6px_rgba(0,212,255,0.8)]'
    : 'text-[#3B82F6] drop-shadow-[0_0_6px_rgba(59,130,246,0.7)]'
  const tooltipText = isAdminBadge
    ? '✦ Verified Admin'
    : isPro
    ? '✓ Verified Pro Member'
    : '✓ Verified'

  return (
    <div className={cn("inline-flex items-center group relative", className)}>
      <BadgeCheck className={cn("shrink-0", sizeMap[size], colorClass)} />
      
      {showTooltip && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-50 whitespace-nowrap pointer-events-none">
          <div className={cn(
            "rounded px-2.5 py-1 flex flex-col items-center shadow-xl border",
            isAdminBadge
              ? "bg-[#0a1a1f] border-[#00D4FF]/30 shadow-[0_4px_20px_rgba(0,212,255,0.15)]"
              : "bg-[#0d0f1a] border-blue-500/30 shadow-[0_4px_20px_rgba(59,130,246,0.15)]"
          )}>
            <span className={cn(
              "font-mona text-[11px] font-semibold",
              isAdminBadge ? "text-[#00D4FF]" : "text-[#60A5FA]"
            )}>
              {tooltipText}
            </span>
            <div className={cn(
              "w-2 h-2 rotate-45 absolute -bottom-1 left-1/2 -ml-1 border-r border-b",
              isAdminBadge ? "bg-[#0a1a1f] border-[#00D4FF]/30" : "bg-[#0d0f1a] border-blue-500/30"
            )} />
          </div>
        </div>
      )}
    </div>
  )
}
