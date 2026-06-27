'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from "@/lib/utils/cn"

interface OpinionsRightSidebarProps {
  isDayMode?: boolean
}

export function OpinionsRightSidebar({ isDayMode }: OpinionsRightSidebarProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['opinionsRecentActivity'],
    queryFn: async () => {
      const res = await fetch('/api/opinions/recent-activity')
      if (!res.ok) throw new Error('Failed to fetch recent activity')
      return res.json()
    },
    refetchInterval: 60000
  })

  const panelClass = isDayMode
    ? "bg-white border border-gray-200 rounded-lg shadow-sm p-6 transition-all duration-300"
    : "bg-[#0a0a0a] rounded-[1.5rem] p-6 shadow-[8px_8px_16px_rgba(0,0,0,0.6),-4px_-4px_12px_rgba(255,255,255,0.02)] border border-white/[0.03] transition-all duration-300"

  const skeletonBg = isDayMode ? "!bg-gray-100" : "!bg-white/5"

  return (
    <div className={cn("flex flex-col gap-6 w-full", isDayMode ? "text-gray-900" : "text-white")}>
      {/* Top Recent Developers */}
      <div className={cn(panelClass, "flex flex-col")}>
        <h3 className={cn(
          "text-[10px] font-bold tracking-widest uppercase mb-6 px-1",
          isDayMode ? "text-gray-400" : "text-white/20"
        )}>Recent Contributors</h3>
        
        {isLoading ? (
          <div className="flex flex-col gap-4">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton variant="circle" className={cn("w-10 h-10 shrink-0", skeletonBg)} />
                <div className="flex flex-col gap-1 flex-1">
                  <Skeleton className={cn("w-24 h-3", skeletonBg)} />
                  <Skeleton className={cn("w-32 h-2", skeletonBg)} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {data?.recentDevelopers?.length === 0 && (
              <p className={cn("text-xs italic px-1", isDayMode ? "text-gray-400" : "text-white/40")}>
                No recent developers.
              </p>
            )}
            {data?.recentDevelopers?.map((dev: any) => (
              <div key={dev.id} className="flex items-center gap-3 group">
                <Link href={`/profile/${dev.id}`} className="relative shrink-0">
                  <div className={cn(
                    "w-10 h-10 relative rounded-full overflow-hidden border transition-colors",
                    isDayMode
                      ? "border-gray-200 group-hover:border-[#0A66C2]"
                      : "p-[2px] shadow-inner bg-[#0a0a0a] border-white/5 group-hover:border-purple-500/50"
                  )}>
                    <Image 
                      src={dev.avatar_url || "https://www.gravatar.com/avatar/?d=mp"} 
                      alt={dev.full_name || 'Developer'}
                      fill 
                      className="rounded-full object-cover" 
                      unoptimized
                    />
                  </div>
                </Link>
                <div className="flex flex-col flex-1 min-w-0">
                  <Link href={`/profile/${dev.id}`} className="hover:underline">
                    <h4 className={cn(
                      "font-bold text-xs truncate w-full",
                      isDayMode ? "text-gray-900" : "text-white"
                    )}>{dev.full_name || 'Anonymous'}</h4>
                  </Link>
                  <p className={cn(
                    "text-[9px] truncate w-full font-medium",
                    isDayMode ? "text-gray-500" : "text-white/50"
                  )}>
                    {dev.tagline}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Trending Hashtags */}
      <div className={cn(panelClass, "flex flex-col")}>
        <h3 className={cn(
          "text-[10px] font-bold tracking-widest uppercase mb-6 px-1",
          isDayMode ? "text-gray-400" : "text-white/20"
        )}>Trending Topics</h3>
        
        {isLoading ? (
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map(i => (
              <Skeleton key={i} className={cn("w-16 h-6 rounded-full", skeletonBg)} />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {data?.trendingHashtags?.length === 0 && (
              <p className={cn("text-xs italic px-1", isDayMode ? "text-gray-400" : "text-white/40")}>
                No trending topics.
              </p>
            )}
            {data?.trendingHashtags?.map((tag: string) => (
              <span 
                key={tag} 
                className={cn(
                  "px-3 py-1 text-[10px] font-bold tracking-wider rounded-full border transition-colors cursor-default shadow-sm",
                  isDayMode
                    ? "bg-blue-50 text-[#0A66C2] border-blue-200 hover:bg-blue-100"
                    : "bg-white/5 text-[#00D4FF] hover:bg-[#00D4FF]/10 border-white/5 hover:border-[#00D4FF]/30"
                )}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
