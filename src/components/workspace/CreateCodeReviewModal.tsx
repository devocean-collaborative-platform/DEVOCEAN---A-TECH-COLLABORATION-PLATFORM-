import React, { useState } from 'react'
import { X, GitPullRequest, Search, FileCode2 } from 'lucide-react'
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

      // Broadcast as an encrypted chat message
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050505]/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="relative group/modal bg-[#0A0A0A]/90 backdrop-blur-2xl border border-white/10 rounded-3xl w-full max-w-md shadow-[0_30px_100px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[90vh] transition-all duration-500 hover:border-[#625DF5]/30 perspective-1000">
        {/* Dynamic Glow Background */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#625DF5]/10 rounded-full blur-[80px] pointer-events-none group-hover/modal:bg-[#625DF5]/20 transition-colors duration-700" />
        
        <div className="relative px-6 py-5 border-b border-white/5 flex items-center justify-between bg-white/[0.03]">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#625DF5]/20 to-[#625DF5]/5 flex items-center justify-center border border-[#625DF5]/30 shadow-[0_0_20px_rgba(98,93,245,0.15)] ring-1 ring-white/10">
              <GitPullRequest className="w-5 h-5 text-[#625DF5]" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-lexend font-extrabold text-white tracking-tight">Code Review</h2>
              <p className="text-[9px] font-mona font-bold text-white/30 uppercase tracking-[0.2em] mt-0.5">Initialize Secure Protocol</p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/20 hover:text-white p-2 rounded-xl hover:bg-white/5 transition-all active:scale-90 border border-transparent hover:border-white/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[9px] sm:text-[10px] font-mona font-bold text-[#625DF5] uppercase tracking-[0.2em]">R_TITLE</label>
              <span className="text-[8px] font-mono text-white/20">REQUIRED</span>
            </div>
            <div className="relative group/input">
              <input 
                type="text" 
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Brief summary of changes..."
                className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-2xl px-4 text-[12px] sm:text-sm text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#625DF5]/40 focus:bg-white/[0.05] transition-all duration-300"
              />
              <div className="absolute inset-0 rounded-2xl bg-[#625DF5]/5 opacity-0 group-focus-within/input:opacity-100 pointer-events-none transition-opacity" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[9px] sm:text-[10px] font-mona font-bold text-white/40 uppercase tracking-[0.2em]">GITHUB_PR_URL</label>
            <input 
              type="url"
              value={githubPrUrl}
              onChange={e => setGithubPrUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full h-12 bg-white/[0.03] border border-white/10 rounded-2xl px-4 text-[12px] sm:text-sm text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#625DF5]/40 transition-all duration-300"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[9px] sm:text-[10px] font-mona font-bold text-white/40 uppercase tracking-[0.2em]">PR_ID</label>
              <input 
                type="number"
                value={prNumber}
                onChange={e => setPrNumber(e.target.value)}
                placeholder="#000"
                className="w-full h-11 bg-white/[0.03] border border-white/10 rounded-2xl px-4 text-[12px] sm:text-sm text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#625DF5]/40 transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-[9px] sm:text-[10px] font-mona font-bold text-white/40 uppercase tracking-[0.2em]">BRANCH</label>
              <input 
                type="text"
                value={branch}
                onChange={e => setBranch(e.target.value)}
                placeholder="main"
                className="w-full h-11 bg-white/[0.03] border border-white/10 rounded-2xl px-4 text-[12px] sm:text-sm text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#625DF5]/40 transition-all"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[9px] sm:text-[10px] font-mona font-bold text-white/40 uppercase tracking-[0.2em]">DESCRIPTION / CODE</label>
            <textarea 
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Add context or paste snippet..."
              className="w-full h-32 bg-white/[0.03] border border-white/10 rounded-2xl p-4 text-[12px] sm:text-sm text-white/80 placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-[#625DF5]/40 transition-all resize-none font-mono custom-scrollbar"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-[9px] sm:text-[10px] font-mona font-bold text-white/40 uppercase tracking-[0.2em]">TEAM_REVIEWERS</label>
              <span className="text-[8px] font-mono text-[#625DF5] font-bold">{selectedReviewers.length} SELECTED</span>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-2">
              {members.filter(m => m?.users?.id && m.users.id !== currentUserId).map(member => (
                <div 
                  key={member.users.id}
                  onClick={() => toggleReviewer(member.users.id)}
                  className={cn(
                    "group/rev flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition-all border duration-300 hover:scale-[1.02]",
                    selectedReviewers.includes(member.users.id)
                      ? "bg-[#625DF5]/10 border-[#625DF5]/30 shadow-[0_0_20px_rgba(98,93,245,0.1)]"
                      : "bg-white/[0.02] border-white/5 hover:bg-white/[0.05] hover:border-white/10"
                  )}
                >
                  <div className="w-9 h-9 rounded-xl bg-white/10 overflow-hidden flex-shrink-0 border border-white/10 shadow-lg group-hover/rev:rotate-3 transition-transform">
                    {member.users.avatar_url ? (
                      <img src={member.users.avatar_url} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-white/40">
                        {member.users.full_name?.charAt(0) || '?'}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-lexend font-bold text-white/80 group-hover/rev:text-white transition-colors">{member.users.full_name}</div>
                    <div className="text-[8px] font-mona font-bold text-white/20 uppercase tracking-widest mt-0.5">MEMBER_ACTIVE</div>
                  </div>
                  <div className={cn(
                    "w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-all",
                    selectedReviewers.includes(member.users.id)
                      ? "border-[#625DF5] bg-[#625DF5] shadow-[0_0_10px_rgba(98,93,245,0.5)]"
                      : "border-white/10 group-hover/rev:border-white/30"
                  )}>
                    {selectedReviewers.includes(member.users.id) && (
                      <div className="w-2 h-2 bg-white rounded-sm rotate-45" />
                    )}
                  </div>
                </div>
              ))}
              {members.length <= 1 && (
                <div className="text-center py-8 rounded-2xl border border-dashed border-white/10 bg-white/[0.01]">
                  <div className="text-[10px] sm:text-xs text-white/20 font-lexend font-medium">No other team members detected.</div>
                </div>
              )}
            </div>
          </div>
        </form>

        <div className="p-6 border-t border-white/5 bg-white/[0.03]">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !title || selectedReviewers.length === 0}
            className="group/btn w-full h-12 bg-[#625DF5] hover:bg-[#706CF6] text-white text-[10px] sm:text-xs font-mona font-bold uppercase tracking-[0.25em] rounded-2xl transition-all disabled:opacity-30 disabled:grayscale disabled:cursor-not-allowed flex items-center justify-center gap-3 shadow-[0_15px_30px_rgba(98,93,245,0.3)] hover:shadow-[0_20px_40px_rgba(98,93,245,0.4)] active:scale-95 ring-1 ring-white/20 overflow-hidden relative"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-1000" />
            {isSubmitting ? (
              <span className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <FileCode2 className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                INITIATE_REVIEW_REQUEST
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
