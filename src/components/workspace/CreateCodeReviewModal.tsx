import React, { useState } from 'react'
import { X, GitPullRequest, FileCode2, Code2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { encryptForWorkspace } from '@/lib/encryption'
import { sendMessageAction } from '@/app/actions/chat'

interface CreateCodeReviewModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  currentUserId: string
  members: any[]
}

export function CreateCodeReviewModal({ isOpen, onClose, workspaceId, currentUserId, members }: CreateCodeReviewModalProps) {
  const [title, setTitle] = useState('')
  const [prNumber, setPrNumber] = useState('')
  const [branch, setBranch] = useState('')
  const [githubPrUrl, setGithubPrUrl] = useState('')
  const [description, setDescription] = useState('')
  const [selectedReviewers, setSelectedReviewers] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title || selectedReviewers.length === 0) return

    setIsSubmitting(true)
    try {
      const res = await fetch('/api/code-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          title,
          prNumber: prNumber ? parseInt(prNumber) : null,
          branch,
          githubPrUrl,
          description,
          reviewerIds: selectedReviewers,
        })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create code review request')

      const reviewId = data.reviewId

      const payload = {
        type: 'code_review_request',
        payload: {
          reviewId,
          title,
          prNumber,
          branch,
          githubPrUrl,
          description,
          reviewerIds: selectedReviewers,
          requestedBy: currentUserId,
          status: 'pending',
          approvalStatus: selectedReviewers.reduce((acc: any, id: string) => ({ ...acc, [id]: 'pending' }), {})
        }
      }

      const payloadStr = JSON.stringify(payload)
      const ciphertext = await encryptForWorkspace(payloadStr, workspaceId)
      // Review requests are encrypted JSON carried as a normal chat message.
      // `messages.message_type` intentionally has no code_review enum value in
      // existing databases; the payload marker is what the chat renderer uses
      // to display the review card.
      const delivery = await sendMessageAction(workspaceId, ciphertext, { message_type: 'text' })
      if (!delivery.success) throw new Error(delivery.error || 'Review request could not be delivered to the team chat')

      onClose()
      setTitle('')
      setPrNumber('')
      setBranch('')
      setGithubPrUrl('')
      setDescription('')
      setSelectedReviewers([])
    } catch (err: any) {
      console.error(err)
      alert(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const toggleReviewer = (userId: string) => {
    setSelectedReviewers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="relative w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh] rounded-lg border border-violet-300/15 shadow-[0_24px_90px_rgba(0,0,0,0.9),0_0_40px_rgba(99,102,241,0.08)] bg-gradient-to-br from-[#11131a] via-[#0d0f15] to-[#08090d] font-manrope">
        {/* Black shiny overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.07)_0%,transparent_40%,rgba(255,255,255,0.03)_100%)] pointer-events-none" />
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

        <div className="relative px-6 py-5 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-violet-400/[0.08] via-transparent to-cyan-300/[0.05]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-400/10 flex items-center justify-center border border-emerald-400/30 shadow-[0_0_20px_rgba(16,185,129,0.15)]">
              <GitPullRequest className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-manrope font-semibold text-lg text-white tracking-tight">Code Review</h2>
              <p className="font-manrope text-xs text-white/45 mt-1">Request a focused review from your team</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white p-1.5 rounded-sm hover:bg-white/5 transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative flex-1 overflow-y-auto p-6 md:p-7 space-y-6 custom-scrollbar font-manrope">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
            <label className="font-manrope text-xs font-semibold text-white/65 uppercase tracking-[0.12em]">Review title</label>
              <span className="font-manrope text-[10px] text-emerald-300/80">Required</span>
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Brief summary of changes..."
              className="w-full h-12 bg-black/30 border border-white/10 rounded-lg px-4 font-manrope text-sm text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-violet-400/25 focus:border-violet-300/40 transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-manrope text-xs font-semibold text-white/65 uppercase tracking-[0.12em]">GitHub PR URL</label>
            <input
              type="url"
              value={githubPrUrl}
              onChange={e => setGithubPrUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full h-12 bg-black/30 border border-white/10 rounded-lg px-4 font-manrope text-sm text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-violet-400/25 focus:border-violet-300/40 transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-manrope text-xs font-semibold text-white/65 uppercase tracking-[0.12em]">PR number</label>
              <input
                type="number"
                value={prNumber}
                onChange={e => setPrNumber(e.target.value)}
                placeholder="#000"
                className="w-full h-12 bg-black/30 border border-white/10 rounded-lg px-4 font-manrope text-sm text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-violet-400/25 focus:border-violet-300/40 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-manrope text-xs font-semibold text-white/65 uppercase tracking-[0.12em]">Head branch</label>
              <input
                type="text"
                value={branch}
                onChange={e => setBranch(e.target.value)}
                placeholder="main"
                className="w-full h-12 bg-black/30 border border-white/10 rounded-lg px-4 font-manrope text-sm text-white placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-violet-400/25 focus:border-violet-300/40 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-manrope text-xs font-semibold text-white/65 uppercase tracking-[0.12em]">Context / code snippet</label>
              <span className="flex items-center gap-1 text-[10px] font-manrope text-emerald-300/85"><Code2 className="w-3 h-3" /> Paste code directly</span>
            </div>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Add context or paste snippet..."
              spellCheck={false}
              className="w-full min-h-36 bg-[#080a0e] border border-emerald-400/25 rounded-lg p-4 font-mono text-[12px] leading-relaxed text-slate-200 placeholder:text-white/25 focus:outline-none focus:ring-2 focus:ring-emerald-400/30 focus:border-emerald-300/50 transition-all resize-y custom-scrollbar"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-manrope text-xs font-semibold text-white/65 uppercase tracking-[0.12em]">Reviewers</label>
              <span className="font-manrope text-[11px] font-semibold text-emerald-300">{selectedReviewers.length} selected</span>
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar pr-1">
              {members.filter(m => m?.user?.id && m.user.id !== currentUserId).map(member => (
                <div
                  key={member.user.id}
                  onClick={() => toggleReviewer(member.user.id)}
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all border',
                    selectedReviewers.includes(member.user.id)
                      ? 'bg-emerald-500/10 border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.1)]'
                      : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.04] hover:border-white/15'
                  )}
                >
                  <div className="w-8 h-8 rounded-sm bg-white/5 overflow-hidden flex-shrink-0 border border-white/10">
                    {member.user.avatar_url ? (
                      <img src={member.user.avatar_url} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-lexend text-[11px] font-bold text-white/40">
                        {member.user.full_name?.charAt(0) || '?'}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                      <div className="font-manrope text-sm font-semibold text-white/90 truncate">{member.user.full_name}</div>
                    <div className="font-manrope text-[11px] text-white/35 mt-0.5">{member.project_role || member.role || 'Team member'}</div>
                  </div>
                  <div className={cn(
                    'w-4 h-4 rounded-sm border-2 flex items-center justify-center transition-all',
                    selectedReviewers.includes(member.user.id)
                      ? 'border-emerald-500 bg-emerald-500'
                      : 'border-white/20'
                  )}>
                    {selectedReviewers.includes(member.user.id) && (
                      <div className="w-1.5 h-1.5 bg-white rounded-sm" />
                    )}
                  </div>
                </div>
              ))}
              {members.length <= 1 && (
                <div className="text-center py-6 rounded-sm border border-dashed border-white/10 bg-white/[0.02]">
                  <div className="font-lexend text-[12px] text-white/35">No other team members available.</div>
                </div>
              )}
            </div>
          </div>
        </form>

        <div className="relative p-6 border-t border-white/10 bg-black/35">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !title || selectedReviewers.length === 0}
            className="group/btn relative w-full h-12 overflow-hidden bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-[#04110d] font-manrope font-bold text-sm rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(16,185,129,0.2)]"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/15 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-700" />
            {isSubmitting ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <FileCode2 className="w-4 h-4" />
                Initiate Review Request
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
