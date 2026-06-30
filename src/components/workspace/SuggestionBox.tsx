'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { createPortal } from 'react-dom'
import {
  Plus, X, ThumbsUp, ThumbsDown, MessageSquare, ChevronDown,
  Loader2, Trash2, Send, CheckCircle, XCircle, AlertCircle,
  Zap, ArrowRight, Filter, Search, Lightbulb, RefreshCw
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'

// ─── Types ────────────────────────────────────────────────────────────────────

type SuggestionStatus = 'Pending Review' | 'Under Discussion' | 'Approved' | 'Rejected' | 'Implemented'
type SuggestionCategory = 'Technical' | 'UI/UX' | 'Security' | 'Performance' | 'Business' | 'Marketing' | 'Feature Request'

interface SuggestionComment {
  id: string
  comment: string
  created_at: string
  user_id: string
  user: { id: string; full_name: string; avatar_url: string | null }
}

interface SuggestionVote {
  user_id: string
  vote_type: 'up' | 'down'
}

interface Suggestion {
  id: string
  workspace_id: string
  created_by: string
  assigned_to: string | null
  title: string
  description: string | null
  category: SuggestionCategory
  status: SuggestionStatus
  task_id: string | null
  created_at: string
  creator: { id: string; full_name: string; avatar_url: string | null }
  assignee: { id: string; full_name: string; avatar_url: string | null } | null
  votes: SuggestionVote[]
  comments: SuggestionComment[]
}

interface SuggestionBoxProps {
  workspaceId: string
  currentUserId: string
  currentUserRole: 'owner' | 'admin' | 'member' | 'observer'
  members: Array<{ user_id?: string; id?: string; user?: { id: string; full_name: string; avatar_url: string | null } }>
  canWriteMessages?: boolean
  isBlocked?: boolean
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<SuggestionStatus, { color: string; bg: string; border: string; icon: React.ReactNode }> = {
  'Pending Review': { color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', icon: <AlertCircle className="w-3 h-3" /> },
  'Under Discussion': { color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', icon: <MessageSquare className="w-3 h-3" /> },
  'Approved': { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', icon: <CheckCircle className="w-3 h-3" /> },
  'Rejected': { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', icon: <XCircle className="w-3 h-3" /> },
  'Implemented': { color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', icon: <Zap className="w-3 h-3" /> },
}

const CATEGORIES: SuggestionCategory[] = ['Technical', 'UI/UX', 'Security', 'Performance', 'Business', 'Marketing', 'Feature Request']
const STATUSES: SuggestionStatus[] = ['Pending Review', 'Under Discussion', 'Approved', 'Rejected', 'Implemented']

const CATEGORY_COLORS: Record<SuggestionCategory, string> = {
  'Technical': 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
  'UI/UX': 'text-pink-400 bg-pink-500/10 border-pink-500/20',
  'Security': 'text-red-400 bg-red-500/10 border-red-500/20',
  'Performance': 'text-orange-400 bg-orange-500/10 border-orange-500/20',
  'Business': 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
  'Marketing': 'text-purple-400 bg-purple-500/10 border-purple-500/20',
  'Feature Request': 'text-blue-400 bg-blue-500/10 border-blue-500/20',
}

// ─── Create Suggestion Modal ──────────────────────────────────────────────────

function CreateSuggestionModal({
  workspaceId,
  members,
  currentUserId,
  onClose,
  onCreated,
}: {
  workspaceId: string
  members: SuggestionBoxProps['members']
  currentUserId: string
  onClose: () => void
  onCreated: (s: Suggestion) => void
}) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<SuggestionCategory>('Feature Request')
  const [assignedTo, setAssignedTo] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const handleSubmit = async () => {
    if (!title.trim()) { toast.error('Title is required'); return }
    setSubmitting(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/suggestions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, category, assigned_to: assignedTo || null }),
      })
      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      onCreated(data)
      toast.success('Suggestion created!')
      onClose()
    } catch (err: any) {
      toast.error(err.message || 'Failed to create suggestion')
    } finally {
      setSubmitting(false)
    }
  }

  if (!mounted) return null
  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      >
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onMouseDown={onClose} />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: 'spring', damping: 28, stiffness: 350 }}
          className="relative w-full max-w-lg bg-[#0d0d0d] border border-white/10 rounded-2xl shadow-[0_0_60px_rgba(0,0,0,0.8)] overflow-hidden"
          onMouseDown={e => e.stopPropagation()}
        >
          {/* Shiny top border */}
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-yellow-500/50 to-transparent" />

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center">
                <Lightbulb className="w-4 h-4 text-yellow-400" />
              </div>
              <div>
                <h3 className="text-sm font-lexend font-bold text-white">New Suggestion</h3>
                <p className="text-[10px] font-mona text-white/30">Share an idea with your team</p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-white/40 hover:text-white transition-all">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Form */}
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-[10px] font-mona font-bold text-white/40 uppercase tracking-wider mb-1.5">Title *</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Use Clerk Authentication"
                onKeyDown={e => { if (e.key === 'Enter') handleSubmit() }}
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm font-mona text-white placeholder-white/20 focus:outline-none focus:border-yellow-500/40 transition-colors"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-[10px] font-mona font-bold text-white/40 uppercase tracking-wider mb-1.5">Description</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Reduce development time by using Clerk instead of building custom auth."
                rows={3}
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm font-mona text-white placeholder-white/20 focus:outline-none focus:border-yellow-500/40 transition-colors resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mona font-bold text-white/40 uppercase tracking-wider mb-1.5">Category</label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as SuggestionCategory)}
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm font-mona text-white focus:outline-none focus:border-yellow-500/40 transition-colors"
                >
                  {CATEGORIES.map(c => <option key={c} value={c} className="bg-[#141414] text-white">{c}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mona font-bold text-white/40 uppercase tracking-wider mb-1.5">Assign To</label>
                <select
                  value={assignedTo}
                  onChange={e => setAssignedTo(e.target.value)}
                  className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-sm font-mona text-white focus:outline-none focus:border-yellow-500/40 transition-colors"
                >
                  <option value="" className="bg-[#141414] text-white">Unassigned</option>
                  {members.map(m => {
                    const uid = m.user?.id || m.user_id || m.id
                    const name = m.user?.full_name || 'Member'
                    return <option key={uid} value={uid} className="bg-[#141414] text-white">{name}</option>
                  })}
                </select>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-4 border-t border-white/[0.06] flex items-center justify-end gap-3">
            <button onClick={onClose} className="px-4 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] text-white/40 hover:text-white text-sm font-mona transition-all">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!title.trim() || submitting}
              className="px-5 py-2 rounded-xl bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/30 text-sm font-mona font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Lightbulb className="w-3.5 h-3.5" />}
              Create Suggestion
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  )
}

// ─── Suggestion Detail Modal ──────────────────────────────────────────────────

function SuggestionDetailModal({
  suggestion,
  workspaceId,
  currentUserId,
  currentUserRole,
  members,
  isBlocked,
  onClose,
  onUpdate,
}: {
  suggestion: Suggestion
  workspaceId: string
  currentUserId: string
  currentUserRole: SuggestionBoxProps['currentUserRole']
  members: SuggestionBoxProps['members']
  isBlocked?: boolean
  onClose: () => void
  onUpdate: (updated: Suggestion) => void
}) {
  const [comments, setComments] = useState<SuggestionComment[]>(suggestion.comments || [])
  const [commentInput, setCommentInput] = useState('')
  const [sendingComment, setSendingComment] = useState(false)
  const [votes, setVotes] = useState<SuggestionVote[]>(suggestion.votes || [])
  const [status, setStatus] = useState<SuggestionStatus>(suggestion.status)
  const [changingStatus, setChangingStatus] = useState(false)
  const [converting, setConverting] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const isAuthority = currentUserRole === 'owner' || currentUserRole === 'admin'
  // Only the creator, the assigned reviewer, or workspace authority can change status
  const isCreator = suggestion.created_by === currentUserId
  const isAssignee = suggestion.assigned_to === currentUserId
  const canChangeStatus = isAuthority || isCreator || isAssignee

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [comments])

  const upvotes = votes.filter(v => v.vote_type === 'up').length
  const downvotes = votes.filter(v => v.vote_type === 'down').length
  const myVote = votes.find(v => v.user_id === currentUserId)?.vote_type

  const handleVote = async (voteType: 'up' | 'down') => {
    try {
      await fetch(`/api/workspaces/${workspaceId}/suggestions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'vote', id: suggestion.id, vote_type: voteType }),
      })
      // Optimistic update
      setVotes(prev => {
        const existing = prev.find(v => v.user_id === currentUserId)
        if (existing) {
          if (existing.vote_type === voteType) return prev.filter(v => v.user_id !== currentUserId)
          return prev.map(v => v.user_id === currentUserId ? { ...v, vote_type: voteType } : v)
        }
        return [...prev, { user_id: currentUserId, vote_type: voteType }]
      })
    } catch { toast.error('Vote failed') }
  }

  const handleComment = async () => {
    if (!commentInput.trim() || sendingComment) return
    setSendingComment(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/suggestions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'comment', id: suggestion.id, comment: commentInput.trim() }),
      })
      if (!res.ok) throw new Error(await res.text())
      const newComment = await res.json()
      setComments(prev => [...prev, newComment])
      setCommentInput('')
    } catch (err: any) {
      toast.error(err.message || 'Failed to comment')
    } finally {
      setSendingComment(false)
    }
  }

  const handleDeleteComment = async (commentId: string) => {
    try {
      await fetch(`/api/workspaces/${workspaceId}/suggestions?commentId=${commentId}`, { method: 'DELETE' })
      setComments(prev => prev.filter(c => c.id !== commentId))
    } catch { toast.error('Delete failed') }
  }

  const handleStatusChange = async (newStatus: SuggestionStatus) => {
    setChangingStatus(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/suggestions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: suggestion.id, status: newStatus }),
      })
      if (!res.ok) throw new Error()
      setStatus(newStatus)
      onUpdate({ ...suggestion, status: newStatus, votes, comments })
      toast.success(`Status updated to "${newStatus}"`)
    } catch { toast.error('Failed to update status') }
    finally { setChangingStatus(false) }
  }

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const handleConvertToTask = async () => {
    setConverting(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/suggestions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'convert_to_task', id: suggestion.id }),
      })
      if (!res.ok) throw new Error()
      toast.success('✅ Converted to task on Kanban board!')
      onUpdate({ ...suggestion, status: 'Implemented', votes, comments })
      setStatus('Implemented')
    } catch { toast.error('Failed to convert to task') }
    finally { setConverting(false) }
  }

  const statusCfg = STATUS_CONFIG[status]

  if (!mounted) return null
  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      >
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onMouseDown={onClose} />
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: 'spring', damping: 28, stiffness: 350 }}
          className="relative w-full max-w-2xl bg-[#0d0d0d] border border-white/10 rounded-2xl shadow-[0_0_60px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden"
          style={{ maxHeight: '85vh' }}
          onMouseDown={e => e.stopPropagation()}
        >
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-yellow-500/50 to-transparent" />

          {/* Header */}
          <div className="flex items-start justify-between px-5 py-4 border-b border-white/[0.06] shrink-0">
            <div className="flex-1 min-w-0 pr-4">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-mona font-bold ${statusCfg.color} ${statusCfg.bg} ${statusCfg.border}`}>
                  {statusCfg.icon} {status}
                </span>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-mona font-bold ${CATEGORY_COLORS[suggestion.category]}`}>
                  {suggestion.category}
                </span>
              </div>
              <h2 className="font-lexend font-bold text-base text-white leading-snug">{suggestion.title}</h2>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <p className="text-[11px] font-mona text-white/30">
                  By {suggestion.creator?.full_name || 'Unknown'} · {formatDistanceToNow(new Date(suggestion.created_at), { addSuffix: true })}
                </p>
                {suggestion.assignee && (
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08]">
                    <span className="text-[10px] font-mona text-white/30">Reviewer</span>
                    <div className="w-4 h-4 rounded-full overflow-hidden shrink-0 border border-white/[0.15] bg-white/[0.06]">
                      {suggestion.assignee.avatar_url ? (
                        <img src={suggestion.assignee.avatar_url} alt={suggestion.assignee.full_name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[8px] font-bold text-white/50">
                          {suggestion.assignee.full_name?.[0]?.toUpperCase() || '?'}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] font-mona font-semibold text-white/70">{suggestion.assignee.full_name}</span>
                  </div>
                )}
              </div>
            </div>
            <button onClick={onClose} className="shrink-0 p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-white/40 hover:text-white transition-all">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto min-h-0">
            {/* Description */}
            {suggestion.description && (
              <div className="px-5 py-4 border-b border-white/[0.04]">
                <p className="text-sm font-mona text-white/60 leading-relaxed">{suggestion.description}</p>
              </div>
            )}

            {/* Voting */}
            <div className="px-5 py-4 border-b border-white/[0.04] flex items-center gap-4">
              <button
                disabled={isBlocked}
                onClick={() => handleVote('up')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-sm font-mona font-bold transition-all disabled:opacity-50 ${myVote === 'up' ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400' : 'bg-white/[0.04] border-white/[0.08] text-white/40 hover:text-emerald-400 hover:border-emerald-500/20'}`}
              >
                <ThumbsUp className="w-3.5 h-3.5" /> {upvotes}
              </button>
              <button
                disabled={isBlocked}
                onClick={() => handleVote('down')}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-sm font-mona font-bold transition-all disabled:opacity-50 ${myVote === 'down' ? 'bg-red-500/20 border-red-500/30 text-red-400' : 'bg-white/[0.04] border-white/[0.08] text-white/40 hover:text-red-400 hover:border-red-500/20'}`}
              >
                <ThumbsDown className="w-3.5 h-3.5" /> {downvotes}
              </button>

              {/* Status Actions — only creator, assignee, or authority */}
              {canChangeStatus && !isBlocked && (
                <div className="ml-auto flex items-center gap-2 flex-wrap">
                  {!isAuthority && (
                    <span className="text-[9px] font-mona text-white/25 italic mr-1">
                      {isCreator ? 'Creator' : 'Reviewer'}
                    </span>
                  )}
                  <select
                    value={status}
                    onChange={e => handleStatusChange(e.target.value as SuggestionStatus)}
                    disabled={changingStatus}
                    className="bg-white/[0.04] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs font-mona text-white focus:outline-none focus:border-yellow-500/40"
                  >
                    {STATUSES.map(s => <option key={s} value={s} className="bg-[#141414] text-white">{s}</option>)}
                  </select>
                  {status === 'Approved' && isAuthority && (
                    <button
                      onClick={handleConvertToTask}
                      disabled={converting}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/15 border border-purple-500/25 text-purple-400 text-xs font-mona font-bold hover:bg-purple-500/25 transition-all disabled:opacity-50"
                    >
                      {converting ? <Loader2 className="w-3 h-3 animate-spin" /> : <ArrowRight className="w-3 h-3" />}
                      Convert to Task
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Comments */}
            <div className="px-5 py-4 space-y-4">
              <h4 className="text-[10px] font-mona font-bold text-white/30 uppercase tracking-wider">
                Discussion ({comments.length})
              </h4>
              {comments.length === 0 ? (
                <p className="text-xs font-mona text-white/20 italic">No comments yet. Start the discussion!</p>
              ) : (
                comments.map(c => (
                  <div key={c.id} className="flex gap-3">
                    <div className="w-7 h-7 rounded-full overflow-hidden shrink-0 bg-white/[0.05] border border-white/[0.08]">
                      {c.user?.avatar_url ? (
                        <img src={c.user.avatar_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-white/40 font-bold bg-gradient-to-br from-yellow-500/20 to-orange-500/20">
                          {c.user?.full_name?.[0]?.toUpperCase() || '?'}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-[11px] font-lexend font-bold text-white/80">{c.user?.full_name || 'Unknown'}
                          {c.user_id === currentUserId && <span className="ml-1.5 text-[9px] text-yellow-400/60 font-normal">(you)</span>}
                        </span>
                        <span className="text-[9px] font-mona text-white/20">{formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}</span>
                      </div>
                      <div className="relative bg-white/[0.04] border border-white/[0.06] rounded-xl rounded-tl-sm px-3 py-2 pr-8">
                        <p className="text-xs font-mona text-white/65 leading-relaxed whitespace-pre-wrap break-words">{c.comment}</p>
                        {c.user_id === currentUserId && (
                          <button
                            onClick={() => handleDeleteComment(c.id)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition-all"
                            title="Delete comment"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          {/* Comment Input */}
          {!isBlocked && (
          <div className="shrink-0 px-5 py-3 border-t border-white/[0.06] flex items-center gap-2">
            <input
              type="text"
              value={commentInput}
              onChange={e => setCommentInput(e.target.value)}
              onKeyDown={e => { e.stopPropagation(); if (e.key === 'Enter') handleComment() }}
              placeholder="Share your thoughts… (Enter to send)"
              className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs font-mona text-white placeholder-white/20 focus:outline-none focus:border-yellow-500/40 transition-colors"
            />
            <button
              onClick={handleComment}
              disabled={!commentInput.trim() || sendingComment}
              className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {sendingComment ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            </button>
          </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  )
}

// ─── Suggestion Card ──────────────────────────────────────────────────────────

function SuggestionCard({
  suggestion,
  currentUserId,
  currentUserRole,
  workspaceId,
  members,
  onVote,
  onClick,
}: {
  suggestion: Suggestion
  currentUserId: string
  currentUserRole: SuggestionBoxProps['currentUserRole']
  workspaceId: string
  members: SuggestionBoxProps['members']
  onVote: (id: string, type: 'up' | 'down') => void
  onClick: () => void
}) {
  const upvotes = suggestion.votes.filter(v => v.vote_type === 'up').length
  const downvotes = suggestion.votes.filter(v => v.vote_type === 'down').length
  const myVote = suggestion.votes.find(v => v.user_id === currentUserId)?.vote_type
  
  const upvoters = suggestion.votes.filter(v => v.vote_type === 'up').map(v => members.find(m => (m.user_id || m.id) === v.user_id)?.user).filter(Boolean)
  const downvoters = suggestion.votes.filter(v => v.vote_type === 'down').map(v => members.find(m => (m.user_id || m.id) === v.user_id)?.user).filter(Boolean)
  
  const statusCfg = STATUS_CONFIG[suggestion.status]

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      className="group cursor-pointer bg-gradient-to-br from-[#141414] to-[#0a0a0a] border border-white/[0.06] rounded-xl p-4 hover:border-yellow-500/20 hover:from-[#181818] transition-all"
    >
      <div className="space-y-3">
        {/* Status + Category */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-mona font-bold ${statusCfg.color} ${statusCfg.bg} ${statusCfg.border}`}>
            {statusCfg.icon} {suggestion.status}
          </span>
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[9px] font-mona font-bold ${CATEGORY_COLORS[suggestion.category]}`}>
            {suggestion.category}
          </span>
        </div>

        {/* Title */}
        <h4 className="text-[13px] font-lexend font-semibold text-white/90 group-hover:text-white transition-colors leading-snug">
          {suggestion.title}
        </h4>

        {/* Description preview */}
        {suggestion.description && (
          <p className="text-[11px] font-mona text-white/40 line-clamp-2 leading-relaxed">{suggestion.description}</p>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-white/[0.04]">
          <div className="flex items-center gap-2">
            {/* Avatar */}
            <div className="w-5 h-5 rounded-full overflow-hidden bg-white/[0.06] border border-white/[0.08]">
              {suggestion.creator?.avatar_url ? (
                <img src={suggestion.creator.avatar_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[8px] text-white/40 font-bold">
                  {suggestion.creator?.full_name?.[0]?.toUpperCase() || '?'}
                </div>
              )}
            </div>
            <span className="text-[10px] font-mona text-white/30">{suggestion.creator?.full_name || 'Unknown'}</span>
          </div>

          <div className="flex items-center gap-3">
            {/* Votes */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <button
                  onClick={e => { e.stopPropagation(); onVote(suggestion.id, 'up') }}
                  className={`flex items-center gap-1 text-[10px] font-mona font-bold transition-colors ${myVote === 'up' ? 'text-emerald-400' : 'text-white/30 hover:text-emerald-400'}`}
                >
                  <ThumbsUp className="w-3 h-3" /> {upvotes}
                </button>
                {upvoters.length > 0 && (
                  <div className="flex -space-x-1 ml-0.5">
                    {upvoters.slice(0, 3).map((u, i) => (
                      <div key={i} className="w-3.5 h-3.5 rounded-full overflow-hidden border border-[#141414] bg-white/10" title={u?.full_name}>
                        {u?.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-[6px] text-white/50">{u?.full_name?.[0]?.toUpperCase()}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={e => { e.stopPropagation(); onVote(suggestion.id, 'down') }}
                  className={`flex items-center gap-1 text-[10px] font-mona font-bold transition-colors ${myVote === 'down' ? 'text-red-400' : 'text-white/30 hover:text-red-400'}`}
                >
                  <ThumbsDown className="w-3 h-3" /> {downvotes}
                </button>
                {downvoters.length > 0 && (
                  <div className="flex -space-x-1 ml-0.5">
                    {downvoters.slice(0, 3).map((u, i) => (
                      <div key={i} className="w-3.5 h-3.5 rounded-full overflow-hidden border border-[#141414] bg-white/10" title={u?.full_name}>
                        {u?.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-[6px] text-white/50">{u?.full_name?.[0]?.toUpperCase()}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {/* Comments */}
            <div className="flex items-center gap-1 text-[10px] font-mona text-white/30">
              <MessageSquare className="w-3 h-3" /> {suggestion.comments.length}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// ─── Main SuggestionBox ───────────────────────────────────────────────────────

export function SuggestionBox({ workspaceId, currentUserId, currentUserRole, members, canWriteMessages = true, isBlocked = false }: SuggestionBoxProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [selectedSuggestion, setSelectedSuggestion] = useState<Suggestion | null>(null)
  const [filterStatus, setFilterStatus] = useState<SuggestionStatus | 'All'>('All')
  const [filterCategory, setFilterCategory] = useState<SuggestionCategory | 'All'>('All')
  const [search, setSearch] = useState('')
  const isAuthority = currentUserRole === 'owner' || currentUserRole === 'admin'

  const fetchSuggestions = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true)
    else setRefreshing(true)
    try {
      const r = await fetch(`/api/workspaces/${workspaceId}/suggestions`)
      const data = r.ok ? await r.json() : []
      setSuggestions(Array.isArray(data) ? data : [])
    } catch {}
    finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [workspaceId])

  useEffect(() => { fetchSuggestions(true) }, [fetchSuggestions])

  const handleVote = async (suggestionId: string, voteType: 'up' | 'down') => {
    try {
      await fetch(`/api/workspaces/${workspaceId}/suggestions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'vote', id: suggestionId, vote_type: voteType }),
      })
      setSuggestions(prev => prev.map(s => {
        if (s.id !== suggestionId) return s
        const existing = s.votes.find(v => v.user_id === currentUserId)
        let newVotes: SuggestionVote[]
        if (existing) {
          if (existing.vote_type === voteType) {
            newVotes = s.votes.filter(v => v.user_id !== currentUserId)
          } else {
            newVotes = s.votes.map(v => v.user_id === currentUserId ? { ...v, vote_type: voteType } : v)
          }
        } else {
          newVotes = [...s.votes, { user_id: currentUserId, vote_type: voteType }]
        }
        return { ...s, votes: newVotes }
      }))
    } catch { toast.error('Vote failed') }
  }

  const filtered = suggestions
    .filter(s => filterStatus === 'All' || s.status === filterStatus)
    .filter(s => filterCategory === 'All' || s.category === filterCategory)
    .filter(s => !search || s.title.toLowerCase().includes(search.toLowerCase()) || s.description?.toLowerCase().includes(search.toLowerCase()))

  // Stats for authority
  const stats = {
    total: suggestions.length,
    approved: suggestions.filter(s => s.status === 'Approved').length,
    rejected: suggestions.filter(s => s.status === 'Rejected').length,
    implemented: suggestions.filter(s => s.status === 'Implemented').length,
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#060606]">
      {/* Header */}
      <div className="shrink-0 px-6 py-4 border-b border-white/[0.05] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center">
            <Lightbulb className="w-4 h-4 text-yellow-400" />
          </div>
          <div>
            <h2 className="font-lexend font-bold text-sm md:text-[16px] text-white">Suggestion Box</h2>
            <p className="text-[10px] md:text-[11px] font-mona text-white/30">{suggestions.length} suggestion{suggestions.length !== 1 ? 's' : ''} from your team</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchSuggestions(false)}
            disabled={refreshing}
            title="Refresh suggestions"
            className="p-2 rounded-xl bg-white/[0.03] border border-white/[0.07] text-white/30 hover:text-white hover:border-white/20 transition-all group disabled:opacity-40"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}`} />
          </button>
          {canWriteMessages && !isBlocked && (
            <button
              onClick={() => setShowCreate(true)}
              className="flex items-center gap-1.5 md:gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-xl bg-yellow-500/15 border border-yellow-500/25 text-yellow-400 text-xs md:text-sm font-mona font-bold hover:bg-yellow-500/25 transition-all active:scale-95"
            >
              <Plus className="w-3 h-3 md:w-3.5 md:h-3.5" /> New Suggestion
            </button>
          )}
        </div>
      </div>

      {/* Authority Stats */}
      {isAuthority && suggestions.length > 0 && (
        <div className="shrink-0 px-6 py-3 border-b border-white/[0.04] grid grid-cols-4 gap-3">
          {[
            { label: 'Total', value: stats.total, color: 'text-white/60' },
            { label: 'Approved', value: stats.approved, color: 'text-emerald-400' },
            { label: 'Rejected', value: stats.rejected, color: 'text-red-400' },
            { label: 'Implemented', value: stats.implemented, color: 'text-purple-400' },
          ].map(({ label, value, color }) => (
            <div key={label} className="text-center p-2 bg-white/[0.02] rounded-lg border border-white/[0.04]">
              <div className={`font-lexend font-bold text-lg ${color}`}>{value}</div>
              <div className="text-[9px] font-mona text-white/30 uppercase tracking-wider">{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="shrink-0 px-6 py-3 border-b border-white/[0.04] flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search suggestions…"
            className="w-full pl-8 pr-3 py-1.5 bg-white/[0.03] border border-white/[0.06] rounded-lg text-xs font-mona text-white placeholder-white/20 focus:outline-none focus:border-yellow-500/30 transition-colors"
          />
        </div>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value as any)}
          className="bg-white/[0.03] border border-white/[0.06] rounded-lg px-2.5 py-1.5 text-xs font-mona text-white/60 focus:outline-none"
        >
          <option value="All" className="bg-[#141414] text-white">All Status</option>
          {STATUSES.map(s => <option key={s} value={s} className="bg-[#141414] text-white">{s}</option>)}
        </select>
        <select
          value={filterCategory}
          onChange={e => setFilterCategory(e.target.value as any)}
          className="bg-white/[0.03] border border-white/[0.06] rounded-lg px-2.5 py-1.5 text-xs font-mona text-white/60 focus:outline-none"
        >
          <option value="All" className="bg-[#141414] text-white">All Categories</option>
          {CATEGORIES.map(c => <option key={c} value={c} className="bg-[#141414] text-white">{c}</option>)}
        </select>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 text-white/20 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-16 h-16 rounded-2xl bg-yellow-500/5 border border-yellow-500/10 flex items-center justify-center">
              <Lightbulb className="w-7 h-7 text-yellow-400/30" />
            </div>
            <div className="text-center">
              <p className="font-lexend font-bold text-white/30 text-sm">No suggestions yet</p>
              <p className="font-mona text-white/20 text-xs mt-1">Be the first to share an idea with the team!</p>
            </div>
            {canWriteMessages && !isBlocked && (
              <button
                onClick={() => setShowCreate(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-mona font-bold hover:bg-yellow-500/15 transition-all"
              >
                <Plus className="w-3.5 h-3.5" /> Create Suggestion
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map(s => (
              <SuggestionCard
                key={s.id}
                suggestion={s}
                currentUserId={currentUserId}
                currentUserRole={currentUserRole}
                workspaceId={workspaceId}
                members={members}
                onVote={handleVote}
                onClick={() => setSelectedSuggestion(s)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      {showCreate && (
        <CreateSuggestionModal
          workspaceId={workspaceId}
          members={members}
          currentUserId={currentUserId}
          onClose={() => setShowCreate(false)}
          onCreated={s => setSuggestions(prev => [s, ...prev])}
        />
      )}

      {selectedSuggestion && (
        <SuggestionDetailModal
          suggestion={selectedSuggestion}
          workspaceId={workspaceId}
          currentUserId={currentUserId}
          currentUserRole={currentUserRole}
          members={members}
          isBlocked={isBlocked}
          onClose={() => setSelectedSuggestion(null)}
          onUpdate={updated => {
            setSuggestions(prev => prev.map(s => s.id === updated.id ? updated : s))
            setSelectedSuggestion(updated)
          }}
        />
      )}
    </div>
  )
}
