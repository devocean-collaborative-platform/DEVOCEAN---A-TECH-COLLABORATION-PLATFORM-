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
    <div className="flex flex-col h-full bg-[#0A0A0A] border-l border-white/[0.04]">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/[0.04] shrink-0">
        <h3 className="font-lexend font-bold text-[14px] text-white flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-white/40" />
          Discussion
        </h3>
        <p className="text-[11px] font-mona text-white/30 mt-1">Discuss milestone progress, blockers, or requirements.</p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="w-5 h-5 animate-spin text-white/20" />
          </div>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-12 h-12 rounded-full bg-white/[0.02] border border-white/[0.05] flex items-center justify-center mb-3">
              <MessageSquare className="w-5 h-5 text-white/20" />
            </div>
            <p className="text-[13px] font-mona text-white/40">No discussion yet</p>
            <p className="text-[11px] font-mona text-white/20 mt-1 max-w-[200px]">Start the conversation about this milestone.</p>
          </div>
        ) : (
          comments.map(comment => {
            const isMe = comment.author_id === currentUserId
            
            return (
              <div key={comment.id} className={`flex gap-3 ${isMe ? 'flex-row-reverse' : ''}`}>
                {/* Avatar */}
                <div className="shrink-0">
                  {comment.author?.avatar_url ? (
                    <img src={comment.author.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover border border-white/10" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-[10px] text-white">
                      {comment.author?.full_name?.[0] ?? '?'}
                    </div>
                  )}
                </div>
                
                {/* Message Body */}
                <div className={`flex flex-col gap-1 max-w-[85%] ${isMe ? 'items-end' : 'items-start'}`}>
                  <div className={`flex items-baseline gap-2 ${isMe ? 'flex-row-reverse' : ''}`}>
                    <span className="text-[11px] font-lexend font-semibold text-white/60">
                      {isMe ? 'You' : comment.author?.full_name}
                    </span>
                    <span className="text-[10px] font-mona text-white/30">{formatTimeAgo(comment.created_at)}</span>
                  </div>
                  <div className={`px-3 py-2 rounded-xl text-[13px] font-mona leading-relaxed whitespace-pre-wrap ${
                    isMe 
                      ? 'bg-[#7B2FFF] text-white rounded-tr-sm' 
                      : 'bg-white/[0.05] text-white/80 rounded-tl-sm border border-white/[0.05]'
                  }`}>
                    {comment.content}
                  </div>
                </div>
              </div>
            )
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-white/[0.04] shrink-0 bg-[#0A0A0A]">
        <div className="relative flex items-end gap-2 bg-white/[0.03] border border-white/[0.08] rounded-xl focus-within:border-[#7B2FFF]/50 transition-colors p-2">
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message... (Shift+Enter for new line)"
            rows={Math.min(5, content.split('\n').length)}
            className="flex-1 bg-transparent border-none outline-none text-[13px] font-mona text-white placeholder-white/30 resize-none py-1.5 px-2 max-h-[120px] custom-scrollbar"
            style={{ minHeight: '36px' }}
          />
          <button
            onClick={handlePost}
            disabled={!content.trim() || posting}
            className="shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-[#7B2FFF] text-white hover:bg-[#6920e0] transition-colors disabled:opacity-50 disabled:bg-white/10"
          >
            {posting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 ml-0.5" />}
          </button>
        </div>
      </div>
    </div>
  )
}
