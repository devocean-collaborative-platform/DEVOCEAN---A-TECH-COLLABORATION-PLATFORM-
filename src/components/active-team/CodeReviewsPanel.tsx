'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { GitPullRequest, GitBranch, FileCode2, CheckCircle2, Clock3, MessageSquare, ShieldCheck, ArrowLeft, ExternalLink, RefreshCw } from 'lucide-react'
import { CodeReviewRequestCard } from '@/components/workspace/CodeReviewRequestCard'
import { CreateCodeReviewModal } from '@/components/workspace/CreateCodeReviewModal'
import type { Workspace } from '@/types/workspace.types'
import type { MemberWithUser } from '@/types/workspace.types'
import type { DecryptedMessage } from '@/types/message.types'

interface CodeReviewsPanelProps {
  workspace: Workspace
  currentUserId: string
  members: MemberWithUser[]
  messages: DecryptedMessage[]
  isReadOnly?: boolean
}

export function CodeReviewsPanel({
  workspace,
  currentUserId,
  members,
  messages,
  isReadOnly = false,
}: CodeReviewsPanelProps) {
  const [isCreateCodeReviewOpen, setIsCreateCodeReviewOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [diffData, setDiffData] = useState<any>(null)
  const [diffLoading, setDiffLoading] = useState(false)
  const [liveStatuses, setLiveStatuses] = useState<Record<string, { status: string; approval_status: Record<string, string> }>>({})
  const [statusLoading, setStatusLoading] = useState(false)

  const reviews = useMemo(
    () =>
      messages.filter(
        msg =>
          msg.message_type === 'code_review' ||
          msg.decryptedContent?.includes('"type":"code_review_request"') ||
          msg.content?.includes('"type":"code_review_request"'),
      ),
    [messages],
  )

  const getPayload = (message: DecryptedMessage) => {
    try { return JSON.parse(message.decryptedContent || message.content)?.payload ?? {} } catch { return {} }
  }

  const fetchStatuses = () => {
    if (reviews.length === 0) return
    const reviewIds = reviews.map(msg => getPayload(msg)?.reviewId).filter(Boolean)
    if (reviewIds.length === 0) return
    setStatusLoading(true)
    fetch('/api/code-review/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewIds }),
    })
      .then(res => res.ok ? res.json() : { statuses: {} })
      .then(data => setLiveStatuses(data.statuses || {}))
      .catch(() => {})
      .finally(() => setStatusLoading(false))
  }

  useEffect(() => { fetchStatuses() }, [reviews.length])

  const getLiveStatus = (msg: DecryptedMessage): string => {
    const payload = getPayload(msg)
    const reviewId = payload?.reviewId
    if (reviewId && liveStatuses[reviewId]) {
      return liveStatuses[reviewId].status || payload.status || 'pending'
    }
    return payload.status || 'pending'
  }

  const selectedReview = reviews.find(review => review.id === selectedId) ?? null
  const selectedPayload = useMemo(() => {
    if (!selectedReview) return null
    try {
      const parsed = JSON.parse(selectedReview.decryptedContent || selectedReview.content)
      return parsed?.payload ?? null
    } catch { return null }
  }, [selectedReview])

  useEffect(() => {
    const prNumber = selectedPayload?.prNumber
    if (!selectedReview || !prNumber) { setDiffData(null); return }
    let cancelled = false
    setDiffLoading(true)
    fetch(`/api/workspaces/${workspace.id}/github/pr-diff/${encodeURIComponent(String(prNumber))}`)
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (!cancelled) setDiffData(data) })
      .catch(() => { if (!cancelled) setDiffData(null) })
      .finally(() => { if (!cancelled) setDiffLoading(false) })
    return () => { cancelled = true }
  }, [selectedReview, selectedPayload?.prNumber, workspace.id])

  const reviewStats = useMemo(() => {
    const statuses = reviews.map(msg => getLiveStatus(msg))
    return {
      total: reviews.length,
      pending: statuses.filter(s => s === 'pending').length,
      approved: statuses.filter(s => s === 'approved').length,
      changes: statuses.filter(s => s === 'changes_requested').length,
    }
  }, [reviews, liveStatuses])

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8 custom-scrollbar bg-[#08090d] font-manrope">
      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div>
          <h3 className="font-manrope font-semibold text-xl md:text-2xl text-white tracking-tight">Review Code</h3>
          <p className="font-mona text-[11px] md:text-[13px] text-[#A0A0A0]">Inspect changes, discuss implementation, and ship with confidence.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={fetchStatuses}
            disabled={statusLoading}
            title="Refresh statuses from database"
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white/50 hover:text-white transition-all disabled:opacity-40"
          >
            <RefreshCw className={`w-4 h-4 ${statusLoading ? 'animate-spin' : ''}`} />
          </button>
          {!isReadOnly && (
            <button
              onClick={() => setIsCreateCodeReviewOpen(true)}
              className="flex items-center gap-2 h-9 px-3 md:px-4 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-[#04110d] font-manrope font-bold text-xs md:text-sm rounded-xl transition-all shadow-lg shadow-emerald-500/10"
            >
              <GitPullRequest className="w-4 h-4" /> <span className="hidden sm:inline">Request Review</span>
            </button>
          )}
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-[#22C55E]/50">
            <GitPullRequest className="w-7 h-7" />
          </div>
          <p className="font-lexend font-medium text-white/60 mb-1">No active reviews</p>
          <p className="font-mona text-[13px] text-white/30">Submit a pull request or code snippet for the team to review.</p>
        </div>
      ) : selectedReview ? (
        <div className="space-y-4">
          <button onClick={() => setSelectedId(null)} className="inline-flex items-center gap-2 text-xs text-white/50 hover:text-white transition-colors"><ArrowLeft className="w-4 h-4" /> All reviews</button>

          {/* Code Diff Panel — full width, split into removed (left) + added (right) */}
          <section className="rounded-lg border border-white/10 bg-[#0d1117] overflow-hidden w-full">
            <div className="p-4 md:p-5 border-b border-white/10 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-widest text-violet-300">
                  <GitPullRequest className="w-4 h-4" /> PR #{selectedPayload?.prNumber || 'snippet'}
                  <span className="text-white/30 normal-case tracking-normal">{selectedPayload?.branch || 'team review'}</span>
                </div>
                <h4 className="mt-2 text-base md:text-xl font-lexend font-semibold text-white break-words">{selectedPayload?.title || 'Code review'}</h4>
              </div>
              {selectedPayload?.githubPrUrl && (
                <a href={selectedPayload.githubPrUrl} target="_blank" rel="noreferrer" className="shrink-0 p-2 rounded-lg bg-white/5 text-white/50 hover:text-white">
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>

            {/* Stats bar */}
            <div className="grid grid-cols-3 gap-px bg-white/10 border-b border-white/10">
              <div className="bg-[#0d1117] p-3"><p className="text-[9px] text-white/35 uppercase tracking-widest">Files</p><p className="mt-1 text-lg font-semibold text-white">{diffData?.stats?.changed_files ?? '—'}</p></div>
              <div className="bg-[#0d1117] p-3"><p className="text-[9px] text-emerald-300/60 uppercase tracking-widest">Added</p><p className="mt-1 text-lg font-semibold text-emerald-300">+{diffData?.stats?.additions ?? '—'}</p></div>
              <div className="bg-[#0d1117] p-3"><p className="text-[9px] text-red-300/60 uppercase tracking-widest">Removed</p><p className="mt-1 text-lg font-semibold text-red-300">-{diffData?.stats?.deletions ?? '—'}</p></div>
            </div>

            {/* Split-pane diff: removed on left, added on right */}
            {diffLoading ? (
              <p className="py-12 text-center text-xs text-white/40">Loading pull request diff…</p>
            ) : diffData?.files?.length ? (
              <div className="space-y-3 p-3 md:p-4">
                {diffData.files.map((file: any) => {
                  const removedLines = file.patch ? file.patch.split('\n').filter((l: string) => l.startsWith('-') && !l.startsWith('---')) : []
                  const addedLines = file.patch ? file.patch.split('\n').filter((l: string) => l.startsWith('+') && !l.startsWith('+++')) : []
                  return (
                    <div key={file.filename} className="rounded-xl border border-white/10 overflow-hidden">
                      <div className="flex items-center justify-between gap-3 px-3 py-2 bg-white/[.03]">
                        <span className="flex items-center gap-2 min-w-0 text-xs text-white/75">
                          <FileCode2 className="w-4 h-4 shrink-0 text-violet-300" />
                          <span className="truncate">{file.filename}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px]">
                          <b className="text-emerald-300">+{file.additions}</b> <b className="text-red-300">-{file.deletions}</b>
                        </span>
                      </div>
                      {file.patch ? (
                        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.06] bg-[#07090c]">
                          {/* Removed lines — left pane */}
                          <div className="flex flex-col overflow-hidden">
                            <div className="px-3 py-1.5 bg-red-500/5 border-b border-red-500/10 flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-red-400/60" />
                              <span className="text-[9px] font-bold font-jetbrains uppercase tracking-widest text-red-300/60">Removed</span>
                              <span className="ml-auto text-[9px] font-mono text-red-300/40">{removedLines.length} lines</span>
                            </div>
                            <div className="overflow-y-auto max-h-[320px] custom-scrollbar">
                              <pre className="p-3 text-[11px] leading-relaxed font-mono">
                                {removedLines.length > 0
                                  ? removedLines.map((line: string, i: number) => (
                                      <code key={i} className="block whitespace-pre text-red-300 bg-red-400/5">{line}</code>
                                    ))
                                  : <code className="text-white/20 italic">No removed lines</code>
                                }
                              </pre>
                            </div>
                          </div>
                          {/* Added lines — right pane */}
                          <div className="flex flex-col overflow-hidden">
                            <div className="px-3 py-1.5 bg-emerald-500/5 border-b border-emerald-500/10 flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-emerald-400/60" />
                              <span className="text-[9px] font-bold font-jetbrains uppercase tracking-widest text-emerald-300/60">Added</span>
                              <span className="ml-auto text-[9px] font-mono text-emerald-300/40">{addedLines.length} lines</span>
                            </div>
                            <div className="overflow-y-auto max-h-[320px] custom-scrollbar">
                              <pre className="p-3 text-[11px] leading-relaxed font-mono">
                                {addedLines.length > 0
                                  ? addedLines.map((line: string, i: number) => (
                                      <code key={i} className="block whitespace-pre text-emerald-300 bg-emerald-400/5">{line}</code>
                                    ))
                                  : <code className="text-white/20 italic">No added lines</code>
                                }
                              </pre>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 text-center bg-[#050505]">
                          <span className="font-mona text-xs text-white/30 italic">Binary or large file. Diff not available.</span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="py-12 text-center text-xs text-white/35">This review is a snippet review. Add a GitHub PR URL to enable file-level diffs.</p>
            )}
          </section>

          {/* Review Card — below, full width */}
          <div className="w-full">
            <CodeReviewRequestCard message={selectedReview} currentUserId={currentUserId} members={members} workspaceId={workspace.id} variant="panel" />
          </div>
        </div>
      ) : (
        <>
          {/* Stats — live from DB */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <div className="rounded-xl border border-white/10 bg-white/[.03] p-4">
              <p className="text-[9px] uppercase tracking-widest text-white/40">Total Reviews</p>
              <p className="mt-2 text-2xl font-bold text-white">{reviewStats.total}</p>
              <p className="mt-1 text-[10px] text-white/25">all submitted</p>
            </div>
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/[.04] p-4">
              <p className="text-[9px] uppercase tracking-widest text-amber-200/60">Pending</p>
              <p className="mt-2 text-2xl font-bold text-amber-200">{reviewStats.pending}</p>
              <p className="mt-1 text-[10px] text-amber-200/30">awaiting review</p>
            </div>
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[.04] p-4">
              <p className="text-[9px] uppercase tracking-widest text-emerald-200/60">Approved</p>
              <p className="mt-2 text-2xl font-bold text-emerald-200">{reviewStats.approved}</p>
              <p className="mt-1 text-[10px] text-emerald-200/30">ship ready</p>
            </div>
            <div className="rounded-xl border border-red-400/20 bg-red-400/[.04] p-4">
              <p className="text-[9px] uppercase tracking-widest text-red-200/60">Changes Needed</p>
              <p className="mt-2 text-2xl font-bold text-red-200">{reviewStats.changes}</p>
              <p className="mt-1 text-[10px] text-red-200/30">needs revision</p>
            </div>
          </div>

          {/* Reviews List */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {reviews.map(msg => {
              const payload = getPayload(msg)
              const state = getLiveStatus(msg)
              return (
                <button
                  key={msg.id}
                  onClick={() => setSelectedId(msg.id)}
                  className="text-left rounded-xl border border-white/10 bg-[#0d1117] hover:border-violet-400/40 transition-all overflow-hidden group hover:shadow-[0_0_20px_rgba(139,92,246,0.08)]"
                >
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-3">
                      <span className={`inline-flex items-center gap-1.5 text-[9px] uppercase tracking-widest font-bold px-2 py-1 rounded-full border ${
                        state === 'approved'
                          ? 'text-emerald-300 bg-emerald-400/10 border-emerald-400/20'
                          : state === 'changes_requested'
                          ? 'text-red-300 bg-red-400/10 border-red-400/20'
                          : 'text-amber-300 bg-amber-400/10 border-amber-400/20'
                      }`}>
                        {state === 'approved' ? <CheckCircle2 className="w-3 h-3" /> : <Clock3 className="w-3 h-3" />}
                        {state.replace('_', ' ')}
                      </span>
                      <span className="text-[10px] text-white/35 flex items-center gap-1"><MessageSquare className="w-3 h-3" /> Open</span>
                    </div>
                    <h4 className="mt-4 text-sm md:text-base font-lexend font-semibold text-white line-clamp-2">{payload.title || 'Code review request'}</h4>
                    <pre className="mt-2 text-xs leading-relaxed text-white/40 whitespace-pre-wrap font-mono line-clamp-3">{payload.description || 'Review implementation details and leave feedback.'}</pre>
                  </div>
                  <div className="px-5 py-3 border-t border-white/5 flex items-center justify-between text-[10px] text-white/40">
                    <span className="flex items-center gap-1.5"><GitBranch className="w-3.5 h-3.5 text-violet-300" /> {payload.branch || 'snippet review'}</span>
                    <span className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-300/70" /> {payload.reviewerIds?.length || 0} reviewers</span>
                  </div>
                </button>
              )
            })}
          </div>
        </>
      )}

      <CreateCodeReviewModal
        isOpen={isCreateCodeReviewOpen}
        onClose={() => setIsCreateCodeReviewOpen(false)}
        workspaceId={workspace.id}
        currentUserId={currentUserId}
        members={members}
      />
    </div>
  )
}
