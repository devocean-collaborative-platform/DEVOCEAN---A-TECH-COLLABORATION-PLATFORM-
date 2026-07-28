'use client'
// src/features/github-activity/components/CommitReviewDrawer.tsx

import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, GitCommit, ExternalLink, Loader2, FileCode2, Plus, Minus } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { cn } from '@/lib/utils/cn'

const MAX_DIFF_LINES_SHOWN = 500

interface Props {
  commitSha: string | null
  workspaceId: string
  onClose: () => void
}

function DiffLine({ line, index }: { line: string; index: number }) {
  const isAdd = line.startsWith('+')
  const isDel = line.startsWith('-')
  const isHunk = line.startsWith('@@')

  return (
    <div
      className={cn(
        'flex items-start gap-2 px-3 py-0.5 font-mono text-[10px] leading-relaxed whitespace-pre group',
        isAdd && 'bg-emerald-500/10 text-emerald-400',
        isDel && 'bg-red-500/10 text-red-400',
        isHunk && 'bg-blue-500/5 text-blue-400/70',
        !isAdd && !isDel && !isHunk && 'text-white/40'
      )}
    >
      <span className="w-8 shrink-0 text-right text-white/20 select-none">{index + 1}</span>
      <span className="flex-1 overflow-x-auto">{line}</span>
    </div>
  )
}

function FilePanel({ file }: { file: any }) {
  const lines = (file.patch ?? '').split('\n').slice(0, MAX_DIFF_LINES_SHOWN)

  return (
    <div className="bg-[#050505] border border-white/[0.06] rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#0d0d0d] border-b border-white/[0.04]">
        <div className="flex items-center gap-2 overflow-hidden">
          <FileCode2 className="w-3.5 h-3.5 text-white/40 shrink-0" />
          <span className="font-mono text-[11px] text-white/70 truncate">{file.filename}</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs shrink-0">
          {file.additions > 0 && <span className="text-emerald-400 flex items-center gap-0.5"><Plus className="w-3 h-3" />{file.additions}</span>}
          {file.deletions > 0 && <span className="text-red-400 flex items-center gap-0.5"><Minus className="w-3 h-3" />{file.deletions}</span>}
        </div>
      </div>
      {file.patch ? (
        <div className="overflow-x-auto max-h-80 overflow-y-auto custom-scrollbar">
          {lines.map((line: string, i: number) => (
            <DiffLine key={i} line={line} index={i} />
          ))}
          {(file.patch ?? '').split('\n').length > MAX_DIFF_LINES_SHOWN && (
            <p className="px-4 py-2 text-[10px] text-white/20 font-mona italic">
              Diff truncated at {MAX_DIFF_LINES_SHOWN} lines. View full diff on GitHub.
            </p>
          )}
        </div>
      ) : (
        <p className="px-4 py-3 text-[11px] text-white/30 font-mona italic">Binary or large file — diff not available.</p>
      )}
    </div>
  )
}

export function CommitReviewDrawer({ commitSha, workspaceId, onClose }: Props) {
  const { data: commit, isLoading, error } = useQuery({
    queryKey: ['commit-diff', workspaceId, commitSha],
    queryFn: async () => {
      const res = await fetch(`/api/workspaces/${workspaceId}/github/commit/${commitSha}`)
      if (!res.ok) throw new Error('Failed to fetch commit')
      return res.json()
    },
    enabled: !!commitSha,
  })

  return (
    <AnimatePresence>
      {commitSha && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            onClick={onClose}
          />
          {/* Drawer */}
          <motion.aside
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 h-screen w-full md:w-[80vw] bg-[#0A0A0A] border-l border-white/10 shadow-2xl z-[101] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between shrink-0 bg-[#0A0A0A]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                  <GitCommit className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h2 className="font-lexend font-normal text-white text-lg flex items-center gap-2">
                    Commit Detail
                    {commit && (
                      <span className="text-[10px] font-mono bg-white/5 text-white/50 px-1.5 py-0.5 rounded border border-white/10">
                        {commit.short_sha}
                      </span>
                    )}
                  </h2>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {commit?.github_url && (
                  <a
                    href={commit.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors border border-transparent hover:border-white/10"
                    title="View on GitHub"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-20 text-white/40 space-y-4">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-500/50" />
                  <p className="text-sm font-mona">Loading commit details...</p>
                </div>
              ) : error || !commit ? (
                <div className="flex items-center justify-center py-20 text-red-400/60 font-mona text-sm">
                  Could not load commit details.
                </div>
              ) : (
                <>
                  {/* Message & Stats */}
                  <div className="space-y-4">
                    <p className="font-lexend text-white/90 whitespace-pre-wrap leading-relaxed text-[15px]">
                      {commit.message}
                    </p>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2 text-sm text-white/50 font-mona">
                        <img src={commit.author_avatar_url} alt={commit.author} className="w-5 h-5 rounded-md" />
                        {commit.author}
                      </div>
                      <span className="text-white/20">•</span>
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="text-white/40">{commit.files.length} changed files</span>
                        <span className="text-emerald-400">+{commit.stats.additions}</span>
                        <span className="text-red-400">-{commit.stats.deletions}</span>
                      </div>
                    </div>
                  </div>

                  {/* Diff Panels */}
                  <div className="space-y-3">
                    {commit.files.map((file: any) => (
                      <FilePanel key={file.filename} file={file} />
                    ))}
                  </div>
                </>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
