'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from "@/lib/utils/cn"

export function OpinionsRightSidebar() {
  const { data, isLoading } = useQuery({
    queryKey: ['opinionsRecentActivity'],
    queryFn: async () => {
      const res = await fetch('/api/opinions/recent-activity')
      if (!res.ok) throw new Error('Failed to fetch recent activity')
      return res.json()
    },
    refetchInterval: 60000 // refresh every minute
  })

  const neumorphicClass = "bg-[#0a0a0a] rounded-[1.5rem] p-6 shadow-[8px_8px_16px_rgba(0,0,0,0.6),-4px_-4px_12px_rgba(255,255,255,0.02)] border border-white/[0.03] transition-all duration-300"

  return (
    <div className="flex flex-col gap-6 w-full text-white">
      {/* Top Recent Developers */}
      <div className={cn(neumorphicClass, "flex flex-col")}>
        <h3 className="text-[10px] font-bold tracking-widest uppercase text-white/20 mb-6 px-1">Recent Contributors</h3>
        
        {isLoading ? (
          <div className="flex flex-col gap-4">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton variant="circle" className="w-10 h-10 shrink-0 !bg-white/5" />
                <div className="flex flex-col gap-1 flex-1">
                  <Skeleton className="w-24 h-3 !bg-white/5" />
                  <Skeleton className="w-32 h-2 !bg-white/5" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {data?.recentDevelopers?.length === 0 && (
              <p className="text-xs text-white/40 italic px-1">No recent developers.</p>
            )}
            {data?.recentDevelopers?.map((dev: any) => (
              <div key={dev.id} className="flex items-center gap-3 group">
                <Link href={`/profile/${dev.id}`} className="relative shrink-0">
                  <div className="w-10 h-10 relative rounded-full p-[2px] shadow-inner bg-[#0a0a0a] overflow-hidden border border-white/5 group-hover:border-purple-500/50 transition-colors">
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
                    <h4 className="text-white font-bold text-xs truncate w-full">{dev.full_name || 'Anonymous'}</h4>
                  </Link>
                  <p className="text-[9px] text-white/50 truncate w-full font-medium">
                    {dev.tagline}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Trending Hashtags */}
      <div className={cn(neumorphicClass, "flex flex-col")}>
        <h3 className="text-[10px] font-bold tracking-widest uppercase text-white/20 mb-6 px-1">Trending Topics</h3>
        
        {isLoading ? (
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5].map(i => (
              <Skeleton key={i} className="w-16 h-6 rounded-full !bg-white/5" />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {data?.trendingHashtags?.length === 0 && (
              <p className="text-xs text-white/40 italic px-1">No trending topics.</p>
            )}
            {data?.trendingHashtags?.map((tag: string) => (
              <span 
                key={tag} 
                className="px-3 py-1 bg-white/5 text-[#00D4FF] hover:bg-[#00D4FF]/10 text-[10px] font-bold tracking-wider rounded-full border border-white/5 hover:border-[#00D4FF]/30 transition-colors cursor-default shadow-sm"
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
