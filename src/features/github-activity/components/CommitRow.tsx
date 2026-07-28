'use client'
// src/features/github-activity/components/CommitRow.tsx

import React from 'react'
import { formatDistanceToNow } from 'date-fns'
import { Clock, ExternalLink, ChevronRight } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'

interface Props {
  sha: string
  message: string
  author: string
  authorAvatar?: string
  timestamp: string
  githubUrl: string
  onClick?: () => void
}

export const CommitRow = React.memo(function CommitRow({ sha, message, author, authorAvatar, timestamp, githubUrl, onClick }: Props) {
  return (
    <div onClick={onClick} className="p-5 flex items-start gap-4 hover:bg-white/[0.04] transition-all duration-300 group relative cursor-pointer">
      {/* Accent line */}
      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-0 group-hover:h-3/4 bg-blue-500/50 transition-all duration-500 rounded-r-full" />

      <div className="shrink-0 pt-0.5">
        <div className="p-[1px] rounded-full bg-gradient-to-b from-white/20 to-transparent">
          <Avatar src={authorAvatar} fallback={author[0]?.toUpperCase() ?? '?'} className="w-9 h-9 rounded-full" />
        </div>
      </div>

      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-normal text-white/90 font-lexend truncate group-hover:text-blue-400 transition-colors leading-tight">
            {message}
          </p>
          <div className="flex items-center gap-2 text-[10px] font-mona tracking-wider uppercase mt-1.5">
            <span className="font-normal text-white/50 bg-white/5 px-1.5 py-0.5 rounded">@{author}</span>
            <span className="text-white/10">•</span>
            <span className="text-white/30 flex items-center gap-1">
              <Clock className="w-3 h-3 text-white/20" />
              {formatDistanceToNow(new Date(timestamp))} ago
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-jetbrains text-blue-400/80 bg-blue-500/5 border border-blue-500/10 px-2 py-0.5 rounded tracking-widest">
            {sha.substring(0, 7)}
          </span>
          <a
            href={githubUrl} target="_blank" rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            className="w-8 h-8 rounded-md bg-white/[0.03] border border-white/[0.05] flex items-center justify-center hover:bg-blue-500/10 hover:border-blue-500/20 transition-all"
            title="View on GitHub"
          >
            <ChevronRight className="w-4 h-4 text-white/20 group-hover:text-blue-400 group-hover:translate-x-0.5 transition-all" />
          </a>
        </div>
      </div>
    </div>
  )
})
