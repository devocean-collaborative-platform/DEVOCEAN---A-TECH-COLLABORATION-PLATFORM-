'use client'
// src/features/github-activity/components/PRCommentThread.tsx

import React, { useCallback } from 'react'
import { formatDistanceToNow } from 'date-fns'
import { CheckCircle2, MessageCircle } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { cn } from '@/lib/utils/cn'
import { usePRComments } from '../hooks/usePRComments'
import { usePRActions } from '../hooks/usePRActions'
import { CommentType } from '../types'
import { ACTION_STYLES } from '../constants'

const TYPE_STYLE: Record<CommentType, string> = {
  general:          'border-white/[0.06]',
  inline:           'border-blue-500/20 bg-blue-500/[0.03]',
  snippet:          'border-purple-500/20 bg-purple-500/[0.03]',
  approval:         'border-emerald-500/20 bg-emerald-500/[0.03]',
  change_request:   'border-amber-500/20 bg-amber-500/[0.03]',
}

interface Props {
  workspaceId: string
  threadId: string
  currentUserId: string
}

export const PRCommentThread = React.memo(function PRCommentThread({ workspaceId, threadId, currentUserId }: Props) {
  const { data: comments = [], isLoading } = usePRComments(workspaceId, threadId)
  const { resolveComment } = usePRActions(workspaceId)

  const handleResolve = useCallback((commentId: string) => {
    resolveComment.mutate({ commentId, threadId })
  }, [resolveComment, threadId])

  if (isLoading) return (
    <div className="space-y-3 animate-pulse">
      {[...Array(2)].map((_, i) => (
        <div key={i} className="h-20 rounded-md bg-white/[0.03]" />
      ))}
    </div>
  )

  if (comments.length === 0) return (
    <div className="flex flex-col items-center justify-center py-8 text-white/20">
      <MessageCircle className="w-6 h-6 mb-2" />
      <p className="text-xs font-mona">No comments yet. Start the review.</p>
    </div>
  )

  return (
    <div className="space-y-3">
      {comments.map(comment => (
        <div
          key={comment.id}
          className={cn(
            'rounded-md border p-4 transition-opacity',
            TYPE_STYLE[comment.comment_type],
            comment.is_resolved && 'opacity-50'
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar src={comment.author_avatar} fallback={(comment.author_name ?? 'U')[0]} className="w-6 h-6 rounded-md shrink-0" />
              <div className="min-w-0">
                <span className="text-xs font-normal text-white/80 font-lexend">{comment.author_name ?? 'Unknown'}</span>
                <span className="text-[10px] text-white/30 font-mona ml-2">
                  {formatDistanceToNow(new Date(comment.created_at))} ago
                </span>
              </div>
            </div>

            {!comment.is_resolved && (
              <button
                onClick={() => handleResolve(comment.id)}
                className="shrink-0 flex items-center gap-1 text-[10px] text-white/30 hover:text-emerald-400 transition-colors font-mona"
                title="Mark as resolved"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
              </button>
            )}
            {comment.is_resolved && (
              <span className="text-[10px] text-emerald-400/60 font-mona flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-3 h-3" /> Resolved
              </span>
            )}
          </div>

          {/* Inline context badge */}
          {comment.file_path && (
            <div className="mt-2 text-[9px] font-mono text-blue-400/70 bg-blue-500/5 rounded-md px-2 py-1 w-fit">
              {comment.file_path}:{comment.line_number}
            </div>
          )}

          {/* Body */}
          {comment.body.startsWith('```') ? (
            <pre className="mt-2 bg-[#050505] rounded-md p-3 text-[10px] font-mono text-white/70 overflow-x-auto custom-scrollbar">
              {comment.body.replace(/^```\w*\n?/, '').replace(/\n?```$/, '')}
            </pre>
          ) : (
            <p className="mt-2 text-[12px] text-white/70 font-mona leading-relaxed">{comment.body}</p>
          )}
        </div>
      ))}
    </div>
  )
})
