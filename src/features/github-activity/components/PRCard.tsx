'use client'
// src/features/github-activity/components/PRCard.tsx

import React, { useState, useCallback } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { GitBranch, Eye, Zap, GitMerge } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { cn } from '@/lib/utils/cn'
import { motion } from 'framer-motion'
import type { PRThread } from '../types'
import { PRStatus, MergeMethod } from '../types'
import { STATUS_STYLES } from '../constants'
import { usePRActions } from '../hooks/usePRActions'

interface Props {
  thread: PRThread
  workspaceId: string
  isAdminOrOwner: boolean
  onOpen: (thread: PRThread) => void
}

export const PRCard = React.memo(function PRCard({ thread, workspaceId, isAdminOrOwner, onOpen }: Props) {
  const [hovered, setHovered] = useState(false)
  const { mergePR } = usePRActions(workspaceId)
  const style = STATUS_STYLES[thread.status]

  const canQuickMerge = isAdminOrOwner
    && thread.approvals_count >= 1
    && thread.status !== PRStatus.MERGED
    && thread.status !== PRStatus.CLOSED

  const handleQuickMerge = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    mergePR.mutate({ threadId: thread.id, prNumber: thread.pr_number, method: MergeMethod.SQUASH })
  }, [thread.id, thread.pr_number, mergePR])

  const handleViewDiff = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    onOpen(thread)
  }, [thread, onOpen])

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onOpen(thread)}
      className={cn(
        'relative group p-5 rounded-md bg-[#0a0a0a] border cursor-pointer transition-all duration-300 overflow-hidden',
        thread.status === PRStatus.MERGED
          ? 'border-purple-500/20 hover:border-purple-500/40'
          : 'border-white/[0.06] hover:border-white/15'
      )}
    >
      {/* Status glow */}
      <div className={cn('absolute top-0 left-0 w-full h-[1px] transition-opacity duration-300',
        `bg-gradient-to-r from-transparent ${style.text.replace('text-', 'via-')}/30 to-transparent`,
        hovered ? 'opacity-100' : 'opacity-0'
      )} />

      <div className="flex items-start gap-3">
        {/* Status icon */}
        <div className={cn('w-8 h-8 rounded-md flex items-center justify-center shrink-0 mt-0.5', style.bg, style.border, 'border')}>
          <GitMerge className={cn('w-4 h-4', style.text)} />
        </div>

        <div className="flex-1 min-w-0 pr-2">
          {/* PR number + status */}
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest">PR #{thread.pr_number}</span>
            <span className={cn('text-[9px] font-normal px-1.5 py-0.5 rounded border uppercase tracking-wider', style.bg, style.text, style.border)}>
              {thread.status.replace('_', ' ')}
            </span>
            {thread.approvals_count > 0 && (
              <span className="text-[9px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                ✓ {thread.approvals_count}
              </span>
            )}
          </div>

          <h3 className="text-[13px] font-normal text-white font-lexend leading-snug truncate group-hover:text-white/90">
            {thread.pr_title}
          </h3>

          <div className="flex items-center gap-3 mt-3 flex-wrap">
            <div className="flex items-center gap-1.5 bg-white/5 rounded-md pl-1 pr-2.5 py-0.5 border border-white/[0.04]">
              <Avatar src={thread.author_avatar_url} fallback={thread.author_github[0].toUpperCase()} className="w-4 h-4 rounded-md" />
              <span className="text-[10px] font-semibold text-white/60 font-mona">@{thread.author_github}</span>
            </div>
            {thread.branch_name && (
              <div className="flex items-center gap-1 text-[10px] font-mono text-white/30">
                <GitBranch className="w-3 h-3" />
                <span className="truncate max-w-[100px]">{thread.branch_name}</span>
              </div>
            )}
            {thread.github_updated_at && (
              <span className="text-[10px] text-white/20 font-mona ml-auto">
                {formatDistanceToNow(new Date(thread.github_updated_at))} ago
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Hover action buttons */}
      <div className={cn(
        'absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1.5 transition-all duration-200',
        hovered ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2'
      )}>
        <button onClick={handleViewDiff} title="View Diff"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-blue-500/15 border border-white/10 hover:border-blue-500/30 text-white/40 hover:text-blue-400 transition-all text-[10px] font-normal font-lexend"
        >
          <Eye className="w-3 h-3" /> Diff
        </button>
        {canQuickMerge && (
          <button onClick={handleQuickMerge} title="Quick Merge" disabled={mergePR.isPending}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/20 hover:border-purple-500/40 text-purple-400 transition-all text-[10px] font-normal font-lexend disabled:opacity-40"
          >
            <Zap className="w-3 h-3" /> Merge
          </button>
        )}
      </div>
    </motion.div>
  )
})
