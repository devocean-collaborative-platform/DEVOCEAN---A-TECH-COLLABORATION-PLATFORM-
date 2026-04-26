import React from 'react'
import { Skeleton } from '@/components/ui/Skeleton'

export default function ProfileSkeleton() {
  return (
    <div className="min-h-screen bg-[#060606] pt-24 pb-20 font-lexend">
      <div className="max-w-[1440px] mx-auto px-4 md:px-6">
        
        {/* ── Profile Header Skeleton ── */}
        <div className="rounded-2xl shadow-2xl overflow-hidden bg-[#0a0a0a] border border-white/5">
          {/* Banner */}
          <Skeleton className="w-full aspect-[2/1] sm:aspect-[3/1] md:aspect-[4/1] opacity-20" />
          
          <div className="px-6 md:px-10 pb-8 relative">
            <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-start justify-between">
              
              <div className="flex flex-col sm:flex-row gap-6 items-start w-full">
                {/* Avatar */}
                <Skeleton 
                  variant="circle" 
                  className="-mt-12 sm:-mt-20 w-24 h-24 sm:w-32 sm:h-32 border-4 border-[#1b1b20] shadow-2xl relative z-20" 
                />

                {/* Info Column */}
                <div className="flex-1 min-w-0 pt-3 sm:pt-4 space-y-3">
                  <Skeleton className="h-8 w-[250px] rounded-lg" />
                  <Skeleton className="h-4 w-[180px] rounded-md opacity-60" />
                  <Skeleton className="h-10 w-full max-w-[400px] rounded-xl opacity-30" />
                  
                  <div className="flex items-center gap-6 mt-6">
                    <div className="space-y-1"><Skeleton className="h-6 w-10" /><Skeleton className="h-2 w-16 opacity-30" /></div>
                    <div className="space-y-1"><Skeleton className="h-6 w-10" /><Skeleton className="h-2 w-16 opacity-30" /></div>
                    <div className="space-y-1"><Skeleton className="h-6 w-10" /><Skeleton className="h-2 w-16 opacity-30" /></div>
                  </div>
                </div>
              </div>

              {/* Action Column */}
              <div className="w-full md:w-auto pt-3 sm:pt-4 space-y-4 min-w-[280px]">
                <div className="flex justify-end gap-2 mb-4">
                   <Skeleton className="h-8 w-24 rounded-lg" />
                   <Skeleton variant="circle" className="w-8 h-8 rounded-lg" />
                </div>
                <Skeleton className="w-full h-11 rounded-full opacity-20" />
                <Skeleton className="w-full h-14 rounded-xl" />
              </div>

            </div>
          </div>
        </div>

        {/* ── Tabs Navigation Skeleton ── */}
        <div className="mt-8 mb-4 flex items-center gap-4 px-4 py-3 rounded-2xl bg-[#0a0a0a] border border-white/5">
          <Skeleton className="h-8 w-24 rounded-xl" />
          <Skeleton className="h-8 w-32 rounded-xl opacity-40" />
          <Skeleton className="h-8 w-32 rounded-xl opacity-40" />
        </div>

        {/* ── Two Column Layout Skeleton ── */}
        <div className="mt-8 flex flex-col lg:flex-row gap-8">
          
          {/* LEFT: Main content */}
          <div className="flex-1 space-y-8 min-w-0">
             <div className="bg-[#0a0a0a] border border-white/5 rounded-2xl p-8 space-y-4">
                <Skeleton className="h-6 w-32 rounded-lg" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-[90%]" />
                  <Skeleton className="h-4 w-[95%]" />
                  <Skeleton className="h-4 w-[40%]" />
                </div>
             </div>
             <div className="h-[200px] bg-[#0a0a0a] border border-white/5 rounded-2xl p-8 overflow-hidden opacity-50">
                <Skeleton className="h-full w-full rounded-xl" />
             </div>
             <div className="h-[300px] bg-[#0a0a0a] border border-white/5 rounded-2xl p-8 overflow-hidden opacity-30">
                <Skeleton className="h-full w-full rounded-xl" />
             </div>
          </div>

          {/* RIGHT: Sidebar */}
          <div className="w-full lg:w-80 shrink-0 space-y-6">
            <div className="bg-[#0a0a0a] border border-white/5 rounded-2xl p-6 h-[400px] space-y-6">
                <Skeleton className="h-6 w-32 rounded-lg" />
                <div className="grid grid-cols-4 gap-3">
                  {[1,2,3,4,5,6,7,8].map(i => <Skeleton key={i} className="aspect-square rounded-lg" />)}
                </div>
                <div className="space-y-3 pt-4">
                  <Skeleton className="h-10 w-full rounded-xl" />
                  <Skeleton className="h-10 w-full rounded-xl" />
                </div>
            </div>
          </div>

        </div>

      </div>
    </div>
  )
}

