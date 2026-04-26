'use client'

import React from 'react'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils/cn'

interface OpinionSkeletonProps {
  isDayMode?: boolean
}

export function OpinionSkeleton({ isDayMode }: OpinionSkeletonProps) {
  return (
    <div className={cn(
      "relative overflow-hidden group rounded-2xl p-6 transition-all duration-500",
      isDayMode 
        ? "bg-white border border-black/5 shadow-[0_8px_30px_rgba(0,0,0,0.01)]" 
        : "bg-white/[0.02] border border-white/5"
    )}>
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Skeleton variant="circle" className="w-10 h-10 shrink-0" />
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Skeleton className="w-32 h-4" />
              <Skeleton className="w-20 h-3" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="w-24 h-3" />
              <Skeleton variant="circle" className="w-1 h-1" />
              <Skeleton className="w-16 h-3" />
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="mt-6 flex flex-col gap-3">
        <Skeleton className="w-3/4 h-6" />
        <div className="flex flex-col gap-2">
          <Skeleton className="w-full h-3" />
          <Skeleton className="w-full h-3" />
          <Skeleton className="w-5/6 h-3" />
        </div>
      </div>

      {/* Engagement Bar */}
      <div className={cn(
        "mt-8 pt-4 flex items-center justify-between border-t",
        isDayMode ? "border-black/5" : "border-white/5"
      )}>
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <Skeleton variant="circle" className="w-5 h-5" />
            <Skeleton className="w-4 h-3" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton variant="circle" className="w-5 h-5" />
            <Skeleton className="w-4 h-3" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton variant="circle" className="w-5 h-5" />
            <Skeleton className="w-12 h-3" />
          </div>
        </div>
        <Skeleton variant="circle" className="w-5 h-5" />
      </div>
    </div>
  )
}

