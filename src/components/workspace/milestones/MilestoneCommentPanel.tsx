'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Send, Loader2, MessageSquare } from 'lucide-react'
import type { Milestone, MilestoneComment } from '@/types/milestone.types'
import toast from 'react-hot-toast'

interface MilestoneCommentPanelProps {
  milestone: Milestone
  workspaceId: string
  myRole: string
  currentUserId: string
}

function formatTimeAgo(dateString: string) {
  const date = new Date(dateString)
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)
  
  if (diffInSeconds < 60) return 'now'
  const diffInMinutes = Math.floor(diffInSeconds / 60)
  if (diffInMinutes < 60) return `${diffInMinutes}m`
  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) return `${diffInHours}h`
  const diffInDays = Math.floor(diffInHours / 24)
  if (diffInDays < 7) return `${diffInDays}d`
  
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function renderCommentContent(text: string) {
  if (!text) return null
  const parts = text.split(/(@[A-Za-z0-9_]+(?:\s[A-Za-z0-9_]+)?)/g)
  return parts.map((part, i) => {
    if (part.startsWith('@')) {
      return <span key={i} className="text-[#22C55E] font-semibold">{part}</span>
    }
    return part
  })
}

export function MilestoneCommentPanel({ milestone: m, workspaceId, myRole, currentUserId }: MilestoneCommentPanelProps) {
  const [comments, setComments] = useState<MilestoneComment[]>([])
  const [loading, setLoading] = useState(true)
  const [content, setContent] = useState('')
  const [posting, setPosting] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const fetchComments = async () => {
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/comments`)
      if (res.ok) {
        const data = await res.json()
        setComments(data)
      }
    } catch (err) {
      console.error('Failed to fetch comments', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchComments()
    // In a real app we'd set up a Supabase Realtime subscription here for live comments
  }, [workspaceId, m.id])

  useEffect(() => {
    // Scroll to bottom on new comments
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [comments])

  const handlePost = async () => {
    if (!content.trim()) return
    setPosting(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })
      if (!res.ok) throw new Error()
      setContent('')
      fetchComments()
    } catch {
      toast.error('Failed to post comment')
    } finally {
      setPosting(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handlePost()
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#0A0A0A] border-l border-white/[0.04] font-[Manrope,sans-serif]">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/[0.04] shrink-0">
        <h3 className="font-bold text-[14px] text-white flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-white/40" />
          Discussion
        </h3>
        <p className="text-[11px] text-white/40 mt-1">Discuss milestone progress. Type @ to mention someone.</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-5 h-5 animate-spin text-white/20" />
          </div>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-12 h-12 rounded-full bg-white/[0.02] border border-white/[0.05] flex items-center justify-center mb-3">
              <MessageSquare className="w-5 h-5 text-white/20" />
            </div>
            <p className="text-[13px] font-bold text-white/50">No discussion yet</p>
            <p className="text-[11px] text-white/30 mt-1 max-w-[200px]">Start the conversation about this milestone.</p>
          </div>
        ) : (
          comments.map(comment => {
            const isMe = comment.author_id === currentUserId
            
            return (
              <div key={comment.id} className="flex gap-3 items-start group">
                {/* Avatar */}
                <div className="shrink-0 mt-0.5">
                  {comment.author?.avatar_url ? (
                    <img src={comment.author.avatar_url} alt="" className="w-8 h-8 rounded-sm object-cover border border-white/10" />
                  ) : (
                    <div className="w-8 h-8 rounded-sm bg-white/10 flex items-center justify-center text-[11px] font-bold text-white">
                      {comment.author?.full_name?.[0] ?? '?'}
                    </div>
                  )}
                </div>
                
                {/* Message Body */}
                <div className="flex flex-col min-w-0 flex-1">
                  <div className="flex items-baseline gap-2 mb-0.5">
                    <span className="text-[12px] font-bold text-white">
                      {comment.author?.full_name ?? 'Unknown User'}
                    </span>
                    <span className="text-[10px] font-medium text-white/30 group-hover:text-white/50 transition-colors">
                      {formatTimeAgo(comment.created_at)}
                    </span>
                  </div>
                  <div className="text-[13px] text-white/80 leading-relaxed whitespace-pre-wrap break-words">
                    {renderCommentContent(comment.content)}
                  </div>
                </div>

                {/* Delete button — only for own comments */}
                {isMe && (
                  <button
                    onClick={async () => {
                      try {
                        const res = await fetch(`/api/workspaces/${workspaceId}/milestones/${m.id}/comments`, {
                          method: 'DELETE',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ commentId: comment.id }),
                        })
                        if (res.ok) fetchComments()
                      } catch {}
                    }}
                    className="shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity p-1 text-white/20 hover:text-[#EF4444] rounded"
                    title="Delete comment"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                  </button>
                )}
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-white/[0.04] shrink-0 bg-[#0A0A0A]">
        <div className="relative flex flex-col gap-2">
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message or use @ to mention..."
            rows={Math.min(5, content.split('\n').length)}
            className="w-full bg-transparent border-none outline-none text-[13px] text-white placeholder-white/30 resize-none py-1 custom-scrollbar"
            style={{ minHeight: '40px' }}
          />
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] text-white/20">Shift + Enter for new line</span>
            <button
              onClick={handlePost}
              disabled={!content.trim() || posting}
              className="shrink-0 px-3 py-1.5 flex items-center gap-1.5 rounded-sm bg-[#7B2FFF] text-white hover:bg-[#6920e0] transition-colors disabled:opacity-50 disabled:bg-white/10 text-[11px] font-bold"
            >
              {posting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
