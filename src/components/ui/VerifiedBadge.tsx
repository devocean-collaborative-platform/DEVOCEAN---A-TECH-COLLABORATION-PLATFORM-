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
          <Shield className={cn("shrink-0", sizeMap[size], "text-[#1D9BF0] fill-[#1D9BF0]/20")} />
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
                : "bg-[#0d0f1a]/90 border-[#1D9BF0]/30 shadow-[0_4px_20px_rgba(29,155,240,0.15)]"
            )}>
              <span className={cn(
                "font-lexend text-[10px] font-black uppercase tracking-widest",
                isAdminBadge ? "text-[#00D4FF]" : activeGithubVerified ? "text-[#2ea44f]" : "text-[#1D9BF0]"
              )}>
                {tooltipText}
              </span>
              <div className={cn(
                "w-2 h-2 rotate-45 absolute -bottom-1 left-1/2 -ml-1 border-r border-b",
                isAdminBadge ? "bg-[#0a1a1f] border-[#00D4FF]/30" : activeGithubVerified ? "bg-[#0d1117] border-[#2ea44f]/30" : "bg-[#0d0f1a] border-[#1D9BF0]/30"
              )} />
            </div>
          </div>
        )}
      </div>

      {activeGithubVerified && githubStars !== undefined && githubStars !== null && (
        <div className="flex items-center gap-1 bg-[#2ea44f]/10 border border-[#2ea44f]/20 rounded-full px-1.5 py-0.5 max-sm:px-2 max-sm:py-0.5 group/gh relative">
          <Github className="w-2.5 h-2.5 max-sm:w-3 max-sm:h-3 text-[#2ea44f]" />
          <span className="text-[8px] max-sm:text-[9px] font-black text-[#2ea44f]">
            {githubStars >= 1000 ? (githubStars / 1000).toFixed(githubStars % 1000 === 0 ? 0 : 1) + 'K' : githubStars}
          </span>
          <Star className="w-2 h-2 max-sm:w-2.5 max-sm:h-2.5 text-[#2ea44f] fill-[#2ea44f]" />
          
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover/gh:block z-50 whitespace-nowrap pointer-events-none">
            <div className="bg-[#0d1117]/90 border border-[#2ea44f]/30 rounded px-2.5 py-1 flex flex-col items-center backdrop-blur-md shadow-xl">
              <span className="font-lexend text-[9px] font-black text-[#2ea44f] uppercase tracking-widest">GitHub Proof of Work Verified</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

