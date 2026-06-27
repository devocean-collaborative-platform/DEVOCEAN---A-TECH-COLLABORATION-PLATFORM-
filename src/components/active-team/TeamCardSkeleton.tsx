import React from 'react'
import { Skeleton } from '@/components/ui/Skeleton'

export function TeamCardSkeleton() {
  return (
    <div className="w-full h-full bg-[#0A0A0A] rounded-[24px] border border-white/[0.06] p-6 flex flex-col relative overflow-hidden">
      {/* Subtle Inner Glow simulation */}
      <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/5 to-transparent pointer-events-none" />

      {/* ROW 1: Header */}
      <div className="flex items-start justify-between mb-1.5">
        <div className="space-y-2 w-full">
          <Skeleton className="h-7 w-[60%] rounded-lg" />
          <Skeleton className="h-4 w-[40%] rounded-md opacity-50" />
        </div>
        <Skeleton className="w-8 h-8 rounded-lg opacity-30" />
      </div>

      {/* ROW 2: Members */}
      <div className="flex items-center gap-4 mb-8 mt-5">
        <div className="flex -space-x-3.5 isolate">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="circle" className="w-10 h-10 border-[3px] border-[#0A0A0A] shadow-xl" />
          ))}
        </div>
        <Skeleton className="h-4 w-[30%] rounded-md" />
      </div>

      {/* ROW 3: Type & Role */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="space-y-2">
          <Skeleton className="h-3 w-[40%] opacity-30" />
          <div className="flex items-center gap-2">
            <Skeleton className="w-6 h-6 rounded-md opacity-20" />
            <Skeleton className="h-4 w-[60%] rounded-md" />
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="h-3 w-[40%] opacity-30" />
          <Skeleton className="h-4 w-[70%] rounded-md" />
        </div>
      </div>

      {/* ROW 4: Status / Stats */}
      <div className="space-y-4 mb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Skeleton variant="circle" className="w-2 h-2" />
            <Skeleton className="h-4 w-16" />
          </div>
          <Skeleton className="h-3 w-20 opacity-30" />
        </div>
        <div className="flex items-center gap-4">
          <Skeleton className="h-3 w-16 opacity-20" />
          <Skeleton className="h-3 w-16 opacity-20" />
        </div>
      </div>

      {/* Action Area */}
      <div className="mt-auto pt-6">
        <Skeleton className="w-full h-11 rounded-xl" />
      </div>
    </div>
  )
}

