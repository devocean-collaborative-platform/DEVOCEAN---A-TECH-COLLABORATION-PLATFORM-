import React from 'react'
import { BadgeCheck, Github, Star, Shield } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

interface VerifiedBadgeProps {
  size?: 'sm' | 'md' | 'lg'
  showTooltip?: boolean
  tier?: string | null
  isAdmin?: boolean | null
  isVerified?: boolean | null
  isGithubVerified?: boolean | null
  githubStars?: number | null
  className?: string
}

export function VerifiedBadge({
  size = 'md',
  showTooltip = true,
  tier,
  isAdmin,
  isVerified,
  isGithubVerified,
  githubStars,
  className
}: VerifiedBadgeProps) {
  const isPro = tier === 'pro' || tier === 'enterprise' || tier === 'developer_pro' || !!isVerified
  const activeGithubVerified = isPro && !!isGithubVerified
  const showsBadge = isPro || !!isAdmin || !!isVerified || activeGithubVerified

  if (!showsBadge) return null

  const sizeMap = {
    sm: 'w-[14px] h-[14px]',
    md: 'w-[18px] h-[18px]',
    lg: 'w-6 h-6'
  }

  // Admin always gets cyan badge with priority over pro (even if also pro)
  // Pro members get electric blue
  // GitHub verified gets a specialized GitHub style badge if not admin/pro
  const isAdminBadge = !!isAdmin
  
  let colorClass = isAdminBadge
    ? 'text-[#00D4FF] drop-shadow-[0_0_6px_rgba(0,212,255,0.8)]'
    : isPro
    ? 'text-[#3B82F6] drop-shadow-[0_0_6px_rgba(59,130,246,0.7)]'
    : activeGithubVerified
    ? 'text-[#2ea44f] drop-shadow-[0_0_6px_rgba(46,164,79,0.5)]'
    : 'text-gray-400'

  let tooltipText = isAdminBadge
    ? '✦ Verified Admin'
    : isPro
    ? '✓ Verified Pro Member'
    : activeGithubVerified
    ? 'Verified GitHub Profile'
    : '✓ Verified'

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      <div className="group relative flex items-center">
        {isPro && !isAdminBadge ? (
          <Shield className={cn("shrink-0", sizeMap[size], "text-[#3B82F6] fill-[#3B82F6] drop-shadow-[0_0_6px_rgba(59,130,246,0.7)]")} />
        ) : (
          <BadgeCheck className={cn("shrink-0", sizeMap[size], colorClass)} />
        )}

        {showTooltip && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-50 whitespace-nowrap pointer-events-none">
            <div className={cn(
              "rounded px-2.5 py-1 flex flex-col items-center shadow-xl border backdrop-blur-md",
              isAdminBadge
                ? "bg-[#0a1a1f]/90 border-[#00D4FF]/30 shadow-[0_4px_20px_rgba(0,212,255,0.15)]"
                : activeGithubVerified
                ? "bg-[#0d1117]/90 border-[#2ea44f]/30 shadow-[0_4px_20px_rgba(46,164,79,0.15)]"
                : "bg-[#0d0f1a]/90 border-[#3B82F6]/30 shadow-[0_4px_20px_rgba(59,130,246,0.15)]"
            )}>
              <span className={cn(
                "font-lexend text-[10px] font-black uppercase tracking-widest",
                isAdminBadge ? "text-[#00D4FF]" : activeGithubVerified ? "text-[#2ea44f]" : "text-[#3B82F6]"
              )}>
                {tooltipText}
              </span>
              <div className={cn(
                "w-2 h-2 rotate-45 absolute -bottom-1 left-1/2 -ml-1 border-r border-b",
                isAdminBadge ? "bg-[#0a1a1f] border-[#00D4FF]/30" : activeGithubVerified ? "bg-[#0d1117] border-[#2ea44f]/30" : "bg-[#0d0f1a] border-[#3B82F6]/30"
              )} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
