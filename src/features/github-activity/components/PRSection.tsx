'use client'
// src/features/github-activity/components/PRSection.tsx

import React, { useCallback } from 'react'
import { GitPullRequest, GitMerge } from 'lucide-react'
import { AnimatePresence } from 'framer-motion'
import { PRCard } from './PRCard'
import type { PRThread } from '../types'
import { PRStatus } from '../types'

interface Props {
  threads: PRThread[]
  workspaceId: string
  isAdminOrOwner: boolean
  onOpen: (thread: PRThread) => void
}

export const PRSection = React.memo(function PRSection({ threads, workspaceId, isAdminOrOwner, onOpen }: Props) {
  const open = threads.filter(t => t.status !== PRStatus.MERGED && t.status !== PRStatus.CLOSED)
  const merged = threads.filter(t => t.status === PRStatus.MERGED)

  return (
    <section className="space-y-5">
      <div className="flex items-center gap-2 border-b border-white/[0.04] pb-3">
        <div className="w-7 h-7 rounded-md bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
          <GitPullRequest className="w-3.5 h-3.5 text-emerald-400" />
        </div>
        <h2 className="text-lg font-normal text-white font-lexend tracking-tight">Pull Requests</h2>
        <span className="ml-auto text-[9px] font-mono text-white/30 bg-white/5 px-2 py-0.5 rounded-md">{open.length} open</span>
      </div>

      {/* Open PRs */}
      {open.length === 0 ? (
        <div className="p-8 rounded-md border border-dashed border-white/10 bg-white/[0.01] flex flex-col items-center text-center">
          <GitMerge className="w-8 h-8 text-white/10 mb-3" />
          <p className="text-white/30 font-mona text-sm">No active pull requests.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          <AnimatePresence mode="popLayout">
            {open.map(thread => (
              <PRCard key={thread.id} thread={thread} workspaceId={workspaceId} isAdminOrOwner={isAdminOrOwner} onOpen={onOpen} />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Merged PRs */}
      {merged.length > 0 && (
        <div className="space-y-3">
          <p className="text-[10px] font-jetbrains text-white/20 uppercase tracking-widest">Recently Merged</p>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {merged.slice(0, 4).map(thread => (
              <PRCard key={thread.id} thread={thread} workspaceId={workspaceId} isAdminOrOwner={isAdminOrOwner} onOpen={onOpen} />
            ))}
          </div>
        </div>
      )}
    </section>
  )
})
