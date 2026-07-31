import React from 'react'
import { BadgeCheck, Github, Star } from 'lucide-react'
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
        {/* Twitter-style solid blue tick for Pro Developer */}
        {isPro && !isAdminBadge ? (
          <svg
            viewBox="0 0 24 24"
            className={cn('shrink-0', sizeMap[size])}
            aria-label="Verified Pro Developer"
          >
            {/* Solid blue badge shape */}
            <path
              fill="#1D9BF0"
              d="M20.396 11c-.018-.646-.215-1.275-.57-1.816-.354-.54-.852-.972-1.438-1.246.223-.607.27-1.264.14-1.897-.131-.634-.437-1.218-.882-1.687-.47-.445-1.053-.75-1.687-.882-.633-.13-1.29-.083-1.897.14-.273-.587-.704-1.086-1.245-1.44S11.647 1.62 11 1.604c-.646.017-1.273.213-1.813.568s-.969.854-1.24 1.44c-.608-.223-1.267-.272-1.902-.14-.635.13-1.22.436-1.69.882-.445.47-.749 1.055-.878 1.688-.13.633-.08 1.29.144 1.896-.587.274-1.087.705-1.443 1.245-.356.54-.555 1.17-.574 1.817.02.647.218 1.276.574 1.817.356.54.856.972 1.443 1.245-.224.606-.274 1.263-.144 1.896.13.634.433 1.218.877 1.688.47.443 1.054.747 1.687.878.633.132 1.29.084 1.897-.136.274.586.705 1.084 1.246 1.439.54.354 1.17.551 1.816.569.647-.016 1.276-.213 1.817-.567s.972-.854 1.245-1.44c.604.239 1.266.296 1.903.164.636-.132 1.22-.447 1.68-.907.46-.46.776-1.044.908-1.681s.075-1.299-.165-1.903c.586-.274 1.084-.705 1.439-1.246.354-.54.551-1.17.569-1.816z"
            />
            {/* White checkmark */}
            <path
              fill="white"
              d="M17.5 7.3l-7.1 7.1-3.9-3.9-1.4 1.4 5.3 5.3 8.5-8.5z"
            />
          </svg>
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
        <div className="flex items-center gap-1 bg-[#2ea44f]/10 border border-[#2ea44f]/20 rounded-full px-2 py-0.5 max-sm:px-2.5 max-sm:py-1 group/gh relative">
          <Github className="w-3 h-3 max-sm:w-4 max-sm:h-4 text-[#2ea44f]" />
          <span className="text-[9px] max-sm:text-[11px] font-black text-[#2ea44f]">
            {githubStars >= 1000 ? (githubStars / 1000).toFixed(githubStars % 1000 === 0 ? 0 : 1) + 'K' : githubStars}
          </span>
          <Star className="w-2.5 h-2.5 max-sm:w-3 max-sm:h-3 text-[#2ea44f] fill-[#2ea44f]" />
          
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

