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
      await sendMessageAction(workspaceId, ciphertext)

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
      <div className="relative w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] rounded-sm border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] bg-gradient-to-br from-[#0A0A0A] via-[#111111] to-[#050505]">
        {/* Black shiny overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.07)_0%,transparent_40%,rgba(255,255,255,0.03)_100%)] pointer-events-none" />
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

        <div className="relative px-5 py-4 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-sm bg-emerald-500/10 flex items-center justify-center border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.15)]">
              <GitPullRequest className="w-4 h-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-lexend font-bold text-[15px] text-white tracking-tight">Code Review</h2>
              <p className="font-lexend text-[11px] text-white/40 mt-0.5">Request a review from your team</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white p-1.5 rounded-sm hover:bg-white/5 transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar font-lexend">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-lexend text-[11px] font-semibold text-white/60 uppercase tracking-wide">Review Title</label>
              <span className="font-lexend text-[10px] text-emerald-500/70">Required</span>
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Brief summary of changes..."
              className="w-full h-11 bg-black/40 border border-white/10 rounded-sm px-3 font-lexend text-[13px] text-white placeholder:text-white/25 focus:outline-none focus:ring-1 focus:ring-emerald-500/40 focus:border-emerald-500/30 transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-lexend text-[11px] font-semibold text-white/60 uppercase tracking-wide">GitHub PR URL</label>
            <input
              type="url"
              value={githubPrUrl}
              onChange={e => setGithubPrUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full h-11 bg-black/40 border border-white/10 rounded-sm px-3 font-lexend text-[13px] text-white placeholder:text-white/25 focus:outline-none focus:ring-1 focus:ring-emerald-500/40 transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-lexend text-[11px] font-semibold text-white/60 uppercase tracking-wide">PR ID</label>
              <input
                type="number"
                value={prNumber}
                onChange={e => setPrNumber(e.target.value)}
                placeholder="#000"
                className="w-full h-10 bg-black/40 border border-white/10 rounded-sm px-3 font-lexend text-[13px] text-white placeholder:text-white/25 focus:outline-none focus:ring-1 focus:ring-emerald-500/40 transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="font-lexend text-[11px] font-semibold text-white/60 uppercase tracking-wide">Branch</label>
              <input
                type="text"
                value={branch}
                onChange={e => setBranch(e.target.value)}
                placeholder="main"
                className="w-full h-10 bg-black/40 border border-white/10 rounded-sm px-3 font-lexend text-[13px] text-white placeholder:text-white/25 focus:outline-none focus:ring-1 focus:ring-emerald-500/40 transition-all"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-lexend text-[11px] font-semibold text-white/60 uppercase tracking-wide">Description / Code</label>
              <span className="flex items-center gap-1 text-[10px] font-mona text-emerald-400/80"><Code2 className="w-3 h-3" /> Paste code directly</span>
            </div>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Add context or paste snippet..."
              spellCheck={false}
              className="w-full h-32 bg-[#080a0e] border border-emerald-500/25 rounded-sm p-3 font-mono text-[12px] leading-relaxed text-slate-200 placeholder:text-white/25 focus:outline-none focus:ring-1 focus:ring-emerald-500/50 transition-all resize-none custom-scrollbar"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-lexend text-[11px] font-semibold text-white/60 uppercase tracking-wide">Team Reviewers</label>
              <span className="font-lexend text-[10px] font-semibold text-emerald-400">{selectedReviewers.length} selected</span>
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar pr-1">
              {members.filter(m => m?.user?.id && m.user.id !== currentUserId).map(member => (
                <div
                  key={member.user.id}
                  onClick={() => toggleReviewer(member.user.id)}
                  className={cn(
                    'flex items-center gap-3 p-2.5 rounded-sm cursor-pointer transition-all border',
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
                    <div className="font-lexend text-[13px] font-semibold text-white/90 truncate">{member.user.full_name}</div>
                    <div className="font-lexend text-[10px] text-white/35 mt-0.5">{member.project_role || member.role || 'Team member'}</div>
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

        <div className="relative p-5 border-t border-white/10 bg-black/30">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !title || selectedReviewers.length === 0}
            className="group/btn relative w-full h-11 overflow-hidden bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-lexend font-semibold text-[13px] rounded-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(16,185,129,0.3)]"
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
