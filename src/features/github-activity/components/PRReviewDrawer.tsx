'use client'
// src/features/github-activity/components/PRReviewDrawer.tsx

import React, { useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, GitPullRequest, ExternalLink, Eye, MessageSquare, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { PRDiffViewer } from './PRDiffViewer'
import { PRCommentThread } from './PRCommentThread'
import { PRCommentInput } from './PRCommentInput'
import { PRReviewActions } from './PRReviewActions'
import { usePRActions } from '../hooks/usePRActions'
import type { PRThread } from '../types'
import { PRStatus, CommentType } from '../types'
import { PR_DRAWER_WIDTH, STATUS_STYLES } from '../constants'

type Tab = 'diff' | 'comments' | 'actions'

interface Props {
  thread: PRThread | null
  workspaceId: string
  currentUserId: string
  isAdminOrOwner: boolean
  onClose: () => void
}

export function PRReviewDrawer({ thread, workspaceId, currentUserId, isAdminOrOwner, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('diff')
  const [inlineCtx, setInlineCtx] = useState<{ filePath: string; lineNumber: number } | null>(null)
  const { submitComment } = usePRActions(workspaceId)

  const handleLineClick = useCallback((filePath: string, lineNumber: number) => {
    setInlineCtx({ filePath, lineNumber })
    setTab('comments')
  }, [])

  const handleSubmitComment = useCallback(async (
    body: string, type: CommentType, filePath?: string, lineNumber?: number
  ) => {
    if (!thread) return
    await submitComment.mutateAsync({ threadId: thread.id, body, type, filePath, lineNumber })
    setInlineCtx(null)
  }, [thread, submitComment])

  const statusStyle = thread ? STATUS_STYLES[thread.status] : STATUS_STYLES.open

  const TABS: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'diff',     label: 'Diff',     icon: <Eye className="w-3.5 h-3.5" /> },
    { key: 'comments', label: 'Comments', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { key: 'actions',  label: 'Review',   icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ]

  return (
    <AnimatePresence>
      {thread && (
        <>
          {/* Backdrop */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 z-[50]" onClick={onClose} />

          {/* Drawer */}
          <motion.aside
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="fixed top-0 right-0 h-full w-full md:w-[80vw] bg-[#0a0a0a] border-l border-white/[0.08] shadow-2xl z-[51] flex flex-col overflow-hidden"
          >
            {/* Top gradient line */}
            <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-purple-500/40 to-transparent" />

            {/* Header */}
            <div className="shrink-0 p-5 border-b border-white/[0.06] bg-[#0d0d0d]">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5">
                    <GitPullRequest className="w-4 h-4 text-white/60" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest">PR #{thread.pr_number}</span>
                      <span className={cn('text-[9px] font-normal px-2 py-0.5 rounded border uppercase tracking-wider', statusStyle.bg, statusStyle.text, statusStyle.border)}>
                        {thread.status.replace('_', ' ')}
                      </span>
                    </div>
                    <h2 className="text-sm font-normal text-white font-lexend leading-snug line-clamp-2">
                      {thread.pr_title}
                    </h2>
                    <div className="flex items-center gap-3 mt-2 text-[11px] font-mona text-white/40">
                      <span>by <strong className="text-white/60">@{thread.author_github}</strong></span>
                      {thread.branch_name && <span className="font-mono text-[10px]">{thread.branch_name}</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {thread.github_url && (
                    <a href={thread.github_url} target="_blank" rel="noopener noreferrer"
                      className="p-2 rounded-md bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-colors border border-white/5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button onClick={onClose}
                    className="p-2 rounded-md bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 transition-colors border border-white/5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Tab bar */}
              <div className="flex gap-1">
                {TABS.map(t => (
                  <button key={t.key} onClick={() => setTab(t.key)}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-normal font-lexend transition-all',
                      tab === t.key
                        ? 'bg-purple-500/15 text-purple-400 border border-purple-500/20'
                        : 'text-white/30 hover:text-white/60 hover:bg-white/5'
                    )}
                  >
                    {t.icon} {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5">
              {tab === 'diff' && (
                <PRDiffViewer workspaceId={workspaceId} prNumber={thread.pr_number} onLineClick={handleLineClick} />
              )}
              {tab === 'comments' && (
                <div className="space-y-4">
                  <PRCommentThread workspaceId={workspaceId} threadId={thread.id} currentUserId={currentUserId} />
                  <PRCommentInput
                    threadId={thread.id}
                    onSubmit={handleSubmitComment}
                    inlineContext={inlineCtx ?? undefined}
                    disabled={thread.status === PRStatus.MERGED || thread.status === PRStatus.CLOSED}
                  />
                </div>
              )}
              {tab === 'actions' && (
                <PRReviewActions
                  workspaceId={workspaceId}
                  threadId={thread.id}
                  prNumber={thread.pr_number}
                  status={thread.status}
                  approvalsCount={thread.approvals_count}
                  isAdminOrOwner={isAdminOrOwner}
                  currentUserId={currentUserId}
                />
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
