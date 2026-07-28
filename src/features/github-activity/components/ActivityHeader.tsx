'use client'
// src/features/github-activity/components/ActivityHeader.tsx

import React from 'react'
import { Github, RefreshCw, UserPlus, GitBranch, ChevronDown } from 'lucide-react'

interface Props {
  currentRepo?: string
  allRepos?: string[]
  selectedRepo?: string | null
  isAdminOrOwner: boolean
  onRefresh: () => void
  onRepoChange?: (repo: string) => void
  onInvite: () => void
}

export const ActivityHeader = React.memo(function ActivityHeader({
  currentRepo, allRepos = [], selectedRepo, isAdminOrOwner, onRefresh, onRepoChange, onInvite,
}: Props) {
  const activeRepo = selectedRepo ?? currentRepo ?? ''
  const hasMultipleRepos = allRepos.length > 1

  return (
    <div className="sticky top-0 z-20 bg-[#050505]/90 backdrop-blur-2xl border-b border-white/[0.03] px-4 md:px-10 py-4 md:py-6 flex flex-col gap-4 overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />

      {/* Top row: title + actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="font-lexend font-normal text-lg md:text-2xl text-white flex items-center gap-2 tracking-tight">
          <div className="w-8 h-8 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-center">
            <Github className="w-4 h-4 text-white/80" />
          </div>
          GitHub Activity
          {allRepos.length > 0 && (
            <span className="ml-1 text-[10px] font-mono font-normal text-white/30 bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
              {allRepos.length} {allRepos.length === 1 ? 'repo' : 'repos'}
            </span>
          )}
        </h1>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isAdminOrOwner && (
            <button
              onClick={onInvite}
              className="flex items-center gap-2 px-3 py-2 rounded-md bg-purple-600/10 hover:bg-purple-600/20 border border-purple-500/20 hover:border-purple-500/40 text-purple-400 text-xs font-normal font-lexend transition-all"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Invite
            </button>
          )}
          <button
            onClick={onRefresh}
            className="p-2.5 rounded-md bg-white/[0.03] border border-white/10 hover:bg-white/10 text-white/40 hover:text-white transition-all group flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5 group-active:rotate-180 transition-transform duration-700" />
            <span className="text-[10px] font-normal font-lexend tracking-wide hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Repo toggle row — only shown when at least one repo is connected */}
      {currentRepo && (
        <div className="flex flex-col gap-2">
          {/* Label row */}
          <div className="flex items-center gap-2">
            <GitBranch className="w-3.5 h-3.5 text-white/30" />
            <span className="font-jetbrains text-[9px] text-white/30 uppercase tracking-[0.2em]">
              {hasMultipleRepos ? 'Toggle Repository' : 'Connected Repository'}
            </span>
            {hasMultipleRepos && (
              <span className="flex items-center gap-1.5 ml-auto text-[9px] font-jetbrains text-emerald-400/70 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {allRepos.length} Parallel Streams
              </span>
            )}
          </div>

          {/* Pill toggle group */}
          <div className="flex flex-wrap gap-2">
            {hasMultipleRepos ? (
              allRepos.map(repo => {
                const isActive = activeRepo === repo
                const repoName = repo.split('/').slice(-2).join('/')
                return (
                  <button
                    key={repo}
                    onClick={() => onRepoChange?.(repo)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-mono font-normal transition-all border ${
                      isActive
                        ? 'bg-blue-600 border-blue-500 text-white shadow-[0_0_12px_rgba(59,130,246,0.3)]'
                        : 'bg-white/[0.03] border-white/10 text-white/50 hover:bg-white/[0.07] hover:text-white/80 hover:border-white/20'
                    }`}
                    title={repo}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isActive ? 'bg-white' : 'bg-white/20'}`} />
                    {repoName}
                  </button>
                )
              })
            ) : (
              <div className="flex items-center gap-2 bg-blue-600/15 border border-blue-500/30 rounded-full px-3 py-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                <span className="font-mono text-[11px] text-blue-300 font-normal">
                  {currentRepo.split('/').slice(-2).join('/')}
                </span>
              </div>
            )}
          </div>

          {hasMultipleRepos && (
            <p className="text-[10px] text-white/20 font-mona">
              Tap a repo pill to view its commits and pull requests
            </p>
          )}
        </div>
      )}
    </div>
  )
})

