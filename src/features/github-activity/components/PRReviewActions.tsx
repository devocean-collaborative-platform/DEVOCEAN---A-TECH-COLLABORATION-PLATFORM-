'use client'
// src/features/github-activity/components/PRReviewActions.tsx

import React, { useState, useCallback } from 'react'
import { CheckCircle2, XCircle, GitMerge, ChevronDown, Loader2, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { usePRActions } from '../hooks/usePRActions'
import { MergeMethod, PRStatus } from '../types'
import { APPROVAL_THRESHOLD } from '../constants'

interface Props {
  workspaceId: string
  threadId: string
  prNumber: number
  status: PRStatus
  approvalsCount: number
  isAdminOrOwner: boolean
  currentUserId: string
}

const MERGE_OPTIONS = [
  { value: MergeMethod.MERGE,   label: 'Merge commit',     desc: 'Preserves all commits' },
  { value: MergeMethod.SQUASH,  label: 'Squash & merge',   desc: 'One clean commit' },
  { value: MergeMethod.REBASE,  label: 'Rebase & merge',   desc: 'Linear history' },
]

export const PRReviewActions = React.memo(function PRReviewActions({
  workspaceId, threadId, prNumber, status, approvalsCount, isAdminOrOwner, currentUserId
}: Props) {
  const [mergeMethod, setMergeMethod] = useState<MergeMethod>(MergeMethod.SQUASH)
  const [showMergeOptions, setShowMergeOptions] = useState(false)
  const [note, setNote] = useState('')

  const { submitReview, mergePR } = usePRActions(workspaceId)

  const canMerge = isAdminOrOwner && approvalsCount >= APPROVAL_THRESHOLD && status !== PRStatus.MERGED && status !== PRStatus.CLOSED
  const isMerged = status === PRStatus.MERGED || status === PRStatus.CLOSED
  const canReview = status === PRStatus.OPEN || status === PRStatus.APPROVED || status === PRStatus.CHANGES_REQUESTED

  const handleApprove = useCallback(() => {
    submitReview.mutate({ threadId, action: 'approved', note: note || undefined })
    setNote('')
  }, [threadId, note, submitReview])

  const handleRequestChanges = useCallback(() => {
    submitReview.mutate({ threadId, action: 'changes_requested', note: note || undefined })
    setNote('')
  }, [threadId, note, submitReview])

  const handleMerge = useCallback(() => {
    mergePR.mutate({ threadId, prNumber, method: mergeMethod })
  }, [threadId, prNumber, mergeMethod, mergePR])

  if (isMerged) return (
    <div className="flex items-center justify-center gap-2 py-4 text-purple-400">
      <GitMerge className="w-5 h-5" />
      <span className="font-lexend font-normal text-sm">This PR has been merged</span>
    </div>
  )

  return (
    <div className="space-y-4 pt-4 border-t border-white/[0.06]">
      <p className="text-[10px] font-jetbrains text-white/30 uppercase tracking-widest flex items-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5" /> Your Review
        {approvalsCount > 0 && (
          <span className="ml-auto text-emerald-400">{approvalsCount}/{APPROVAL_THRESHOLD} approval{approvalsCount !== 1 ? 's' : ''}</span>
        )}
      </p>

      {/* Review note */}
      {canReview && (
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Optional review note..."
          rows={2}
          className="w-full bg-[#0a0a0a] border border-white/[0.08] rounded-md px-4 py-2.5 text-xs text-white/70 placeholder:text-white/20 font-mona resize-none focus:outline-none focus:border-white/20"
        />
      )}

      {canReview && (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={handleApprove} disabled={submitReview.isPending}
            className="flex items-center justify-center gap-2 py-2.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 text-xs font-normal font-lexend transition-all disabled:opacity-40"
          >
            {submitReview.isPending
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <CheckCircle2 className="w-3.5 h-3.5" />
            }
            Approve
          </button>
          <button onClick={handleRequestChanges} disabled={submitReview.isPending}
            className="flex items-center justify-center gap-2 py-2.5 rounded-md bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-400 text-xs font-normal font-lexend transition-all disabled:opacity-40"
          >
            <XCircle className="w-3.5 h-3.5" />
            Request Changes
          </button>
        </div>
      )}

      {/* Merge section — admin/owner only */}
      {isAdminOrOwner && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <button
              onClick={handleMerge}
              disabled={!canMerge || mergePR.isPending}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-3 rounded-md font-lexend font-normal text-sm transition-all',
                canMerge
                  ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-[0_0_20px_rgba(147,51,234,0.3)]'
                  : 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
              )}
            >
              {mergePR.isPending
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <GitMerge className="w-4 h-4" />
              }
              {canMerge ? `Merge (${mergeMethod})` : `Needs ${APPROVAL_THRESHOLD - approvalsCount} more approval`}
            </button>
            <button
              onClick={() => setShowMergeOptions(v => !v)}
              className="p-3 rounded-md bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] text-white/40 transition-all"
            >
              <ChevronDown className={cn('w-4 h-4 transition-transform', showMergeOptions && 'rotate-180')} />
            </button>
          </div>

          {showMergeOptions && (
            <div className="grid gap-1">
              {MERGE_OPTIONS.map(opt => (
                <button key={opt.value} onClick={() => { setMergeMethod(opt.value); setShowMergeOptions(false) }}
                  className={cn(
                    'flex items-center justify-between px-4 py-2.5 rounded-md text-xs transition-all border text-left',
                    mergeMethod === opt.value
                      ? 'bg-purple-500/10 border-purple-500/20 text-purple-400'
                      : 'bg-white/[0.02] border-white/[0.04] text-white/50 hover:border-white/10'
                  )}
                >
                  <span className="font-normal font-lexend">{opt.label}</span>
                  <span className="text-[10px] font-mona opacity-60">{opt.desc}</span>
                </button>
              ))}
            </div>
          )}

          {mergePR.error && (
            <p className="text-xs text-red-400 font-mona">{(mergePR.error as Error).message}</p>
          )}
        </div>
      )}
    </div>
  )
})
