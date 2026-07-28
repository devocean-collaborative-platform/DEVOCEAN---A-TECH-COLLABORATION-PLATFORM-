'use client'
// src/features/github-activity/components/CommitsSection.tsx

import React from 'react'
import { GitCommit } from 'lucide-react'
import { CommitRow } from './CommitRow'

interface Commit {
  commit_id: string
  commit_sha: string
  author: string
  author_avatar_url?: string
  message: string
  github_url: string
  created_at: string
}

interface Props {
  commits: Commit[]
  onOpenCommit?: (sha: string) => void
}

export const CommitsSection = React.memo(function CommitsSection({ commits, onOpenCommit }: Props) {
  return (
    <section className="space-y-5">
      <div className="flex items-center gap-2 border-b border-white/[0.04] pb-3">
        <div className="w-7 h-7 rounded-md bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
          <GitCommit className="w-3.5 h-3.5 text-blue-400" />
        </div>
        <h2 className="text-lg font-normal text-white font-lexend tracking-tight">Recent Commits</h2>
        <span className="ml-auto text-[9px] font-mono text-white/30 bg-white/5 px-2 py-0.5 rounded-md">{commits.length} tracked</span>
      </div>

      <div className="bg-[#050505] border border-white/[0.03] rounded-[24px] overflow-hidden shadow-2xl relative">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/[0.02] via-transparent to-transparent opacity-50 pointer-events-none" />
        {commits.length === 0 ? (
          <div className="p-16 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-md bg-white/[0.02] flex items-center justify-center mb-4 border border-white/[0.05]">
              <GitCommit className="w-6 h-6 text-white/10" />
            </div>
            <p className="text-white/30 font-mona text-sm">No recent commits detected.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.02]">
            {commits.map(commit => (
              <CommitRow
                key={commit.commit_id}
                sha={commit.commit_sha}
                message={commit.message}
                author={commit.author}
                authorAvatar={commit.author_avatar_url}
                timestamp={commit.created_at}
                githubUrl={commit.github_url}
                onClick={() => onOpenCommit?.(commit.commit_sha)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  )
})
