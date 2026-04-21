import React from 'react'
import { Skeleton } from '@/components/ui/Skeleton'

/**
 * Premium Skeleton Loading for Team Workspace
 * Matches WorkspaceLayout structure for a seamless transition.
 */
export default function WorkspaceLoading() {
  return (
    <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden bg-[#050505]">
      {/* ── HEADER ── */}
      <header className="h-[74px] border-b border-white/[0.06] flex items-center justify-between px-6 bg-[#000000] shrink-0">
        <div className="flex items-center gap-4">
          <Skeleton className="w-10 h-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="w-[180px] h-5" />
            <Skeleton className="w-[120px] h-3 opacity-50" />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="w-[100px] h-8 rounded-lg" />
          <Skeleton className="w-8 h-8 rounded-md" />
        </div>
      </header>

      {/* ── SPLIT LAYOUT ── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        
        {/* Left Sidebar Skeleton */}
        <aside className="w-[280px] border-r border-white/[0.06] bg-[#0D0D0D] p-5 flex flex-col gap-8 shrink-0">
          {/* Workspace Title & Badge */}
          <div className="flex items-start justify-between">
            <Skeleton className="w-[140px] h-8" />
            <Skeleton className="w-16 h-5 rounded" />
          </div>

          {/* Sidebar Section: Members */}
          <div>
            <Skeleton className="w-24 h-3 mb-4 opacity-30" />
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton variant="circle" className="w-8 h-8" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="w-2/3 h-3" />
                    <Skeleton className="w-1/2 h-2 opacity-50" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar Section: Links/Threads */}
          <div>
            <Skeleton className="w-32 h-3 mb-4 opacity-30" />
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="w-6 h-6 rounded" />
                  <Skeleton className="w-4/5 h-3" />
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Chat Area Skeleton */}
        <main className="flex-1 flex flex-col bg-[#050505]">
          {/* Message List */}
          <div className="flex-1 p-6 space-y-8 overflow-hidden">
            {[1, 2, 3, 4].map((i) => (
              <div 
                key={i} 
                className={`flex gap-4 max-w-[80%] ${i % 2 === 0 ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <Skeleton variant="circle" className="w-9 h-9 shrink-0" />
                <div className={`flex flex-col gap-2 ${i % 2 === 0 ? 'items-end' : ''}`}>
                  <Skeleton className={`h-4 w-24 mb-1 ${i % 2 === 0 ? 'mr-1' : 'ml-1'}`} />
                  <Skeleton className={`h-16 rounded-2xl ${i % 2 === 0 ? 'w-[200px] sm:w-[300px]' : 'w-[250px] sm:w-[400px]'}`} />
                </div>
              </div>
            ))}
          </div>

          {/* Input Area */}
          <div className="p-6 pt-0">
            <div className="bg-[#0A0A0A] border border-white/10 rounded-2xl h-[56px] flex items-center px-4 gap-4">
              <Skeleton className="w-8 h-8 rounded-full opacity-50" />
              <Skeleton className="flex-1 h-5 rounded opacity-20" />
              <div className="flex gap-2">
                <Skeleton className="w-8 h-8 rounded-lg opacity-50" />
                <Skeleton className="w-16 h-8 rounded-lg" />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
