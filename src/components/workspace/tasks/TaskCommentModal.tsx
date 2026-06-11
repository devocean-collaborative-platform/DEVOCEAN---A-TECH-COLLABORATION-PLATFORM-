'use client'

import React, { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Send, MessageSquare, Loader2, Trash2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

interface TaskComment {
  id: string
  comment: string
  created_at: string
  user_id: string
  user: {
    id: string
    full_name: string
    avatar_url: string | null
    primary_profession: string | null
  }
}

interface TaskCommentModalProps {
  taskId: string
  taskTitle: string
  workspaceId: string
  currentUserId: string
  canComment: boolean
  onClose: () => void
  onCountChange?: (count: number) => void
}

export const TaskCommentModal: React.FC<TaskCommentModalProps> = ({
  taskId,
  taskTitle,
  workspaceId,
  currentUserId,
  canComment,
  onClose,
  onCountChange,
}) => {
  const [comments, setComments] = useState<TaskComment[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [input, setInput] = useState('')
  const [isForbidden, setIsForbidden] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const fetchComments = async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks/${taskId}/comments`)
      if (res.status === 403) {
        setIsForbidden(true)
        setLoading(false)
        return
      }
      if (res.ok) {
        const data = await res.json()
        setComments(data)
        onCountChange?.(data.length)
      } else {
        // Silently fail for other errors — don't alert
        console.error('Failed to load comments:', res.status)
      }
    } catch (err: any) {
      console.error('Failed to fetch comments', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchComments()
    // Focus input after modal opens
    setTimeout(() => inputRef.current?.focus(), 300)
  }, [taskId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [comments])

  const handleSubmit = async () => {
    if (!input.trim() || submitting || !canComment) return
    const commentText = input.trim()
    setSubmitting(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comment: commentText }),
      })
      if (res.ok) {
        const newComment = await res.json()
        setInput('')
        setComments(prev => {
          const updated = [...prev, newComment]
          setTimeout(() => onCountChange?.(updated.length), 0)
          return updated
        })
      } else {
        console.error('Failed to post comment:', res.status)
      }
    } catch (err: any) {
      console.error('Failed to post comment', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Stop propagation so DnD keyboard sensor doesn't intercept Spacebar
    e.stopPropagation()
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleDelete = async (commentId: string) => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/tasks/${taskId}/comments?commentId=${commentId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setComments(prev => {
          const updated = prev.filter(c => c.id !== commentId)
          setTimeout(() => onCountChange?.(updated.length), 0)
          return updated
        })
      }
    } catch (err) {
      console.error('Failed to delete comment', err)
    }
  }

  const modal = (
    <AnimatePresence>
      <motion.div
        key="comment-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          onMouseDown={onClose}
        />

        <motion.div
          key="comment-panel"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: 'spring', damping: 28, stiffness: 350 }}
          className="relative w-full max-w-md bg-[#0d0d0d] border border-white/10 rounded-2xl shadow-[0_0_60px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden"
          style={{ maxHeight: '70vh' }}
          onMouseDown={e => e.stopPropagation()}
        >
          {/* Shiny top border */}
          <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-yellow-500/50 to-transparent" />

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06] shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4 text-yellow-400" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-lexend font-bold text-white">Comments</h3>
                <p className="text-[10px] font-mona text-white/30 truncate max-w-[220px]">{taskTitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {comments.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-yellow-500/15 border border-yellow-500/25 text-yellow-400 text-[10px] font-jetbrains font-bold">
                  {comments.length}
                </span>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06] text-white/40 hover:text-white hover:border-white/20 transition-all"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Comments list */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 text-white/20 animate-spin" />
              </div>
            ) : isForbidden ? (
              <div className="flex flex-col items-center justify-center py-10 gap-3 text-center px-4">
                <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-yellow-400/60" />
                </div>
                <p className="text-[13px] font-lexend font-semibold text-white/70">Comments Restricted</p>
                <p className="text-[11px] font-mona text-white/35 leading-relaxed max-w-[220px]">
                  You can view comments here only if you are the task owner, an admin, or an assigned member.
                </p>
              </div>
            ) : comments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 gap-3">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-white/20" />
                </div>
                <p className="text-xs font-mona text-white/30">No comments yet.</p>
                {canComment && (
                  <p className="text-[10px] font-mona text-white/20">Type a comment and press Enter!</p>
                )}
              </div>
            ) : (
              comments.map((c) => (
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
                    <div className="flex items-baseline gap-2 mb-1.5">
                      <span className="text-[11px] font-lexend font-bold text-white/80">
                        {c.user?.full_name || 'Unknown'}
                        {c.user_id === currentUserId && (
                          <span className="ml-1.5 text-[9px] text-yellow-400/60 font-normal">(you)</span>
                        )}
                      </span>
                      <span className="text-[9px] font-mona text-white/20">
                        {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                      </span>
                    </div>
                    <div className="relative bg-white/[0.04] border border-white/[0.06] rounded-xl rounded-tl-sm px-3 py-2 pr-8">
                      <p className="text-xs font-mona text-white/65 leading-relaxed whitespace-pre-wrap break-words">
                        {c.comment}
                      </p>
                      {c.user_id === currentUserId && (
                        <button
                          onClick={() => handleDelete(c.id)}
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

          {/* Input area */}
          {canComment ? (
            <div className="shrink-0 px-4 py-3 border-t border-white/[0.06] flex items-center gap-2">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Write a comment… (Enter to send)"
                className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded-xl px-3 py-2.5 text-xs font-mona text-white placeholder-white/20 focus:outline-none focus:border-yellow-500/40 transition-colors"
              />
              <button
                onClick={handleSubmit}
                disabled={!input.trim() || submitting}
                className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 hover:bg-yellow-500/30 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          ) : (
            <div className="shrink-0 px-4 py-3 border-t border-white/[0.06]">
              <p className="text-[10px] font-mona text-white/20 text-center">
                Only assigned members and admins can comment.
              </p>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // Use portal to render at body level, escaping any overflow/clip constraints
  if (!mounted) return null
  return createPortal(modal, document.body)
}
