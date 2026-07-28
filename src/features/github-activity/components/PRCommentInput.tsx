'use client'
// src/features/github-activity/components/PRCommentInput.tsx

import React, { useState, useCallback } from 'react'
import { Send, Code2, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { CommentType } from '../types'

interface Props {
  threadId: string
  onSubmit: (body: string, type: CommentType, filePath?: string, lineNumber?: number) => Promise<void>
  inlineContext?: { filePath: string; lineNumber: number }
  disabled?: boolean
}

export const PRCommentInput = React.memo(function PRCommentInput({ threadId, onSubmit, inlineContext, disabled }: Props) {
  const [body, setBody] = useState('')
  const [isCode, setIsCode] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = body.trim()
    if (!trimmed || loading) return

    const finalBody = isCode ? `\`\`\`\n${trimmed}\n\`\`\`` : trimmed
    const type = inlineContext ? CommentType.INLINE : (isCode ? CommentType.SNIPPET : CommentType.GENERAL)

    setLoading(true)
    try {
      await onSubmit(finalBody, type, inlineContext?.filePath, inlineContext?.lineNumber)
      setBody('')
      setIsCode(false)
    } finally {
      setLoading(false)
    }
  }, [body, isCode, inlineContext, onSubmit, loading])

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      {inlineContext && (
        <p className="text-[10px] font-mono text-blue-400/70 bg-blue-500/5 border border-blue-500/10 rounded-md px-3 py-1.5">
          Commenting on <strong>{inlineContext.filePath}</strong> line {inlineContext.lineNumber}
        </p>
      )}
      <div className={cn(
        'flex items-end gap-2 bg-[#0a0a0a] border rounded-md p-3 transition-all',
        disabled ? 'opacity-40 pointer-events-none border-white/5' : 'border-white/[0.08] focus-within:border-white/20'
      )}>
        <textarea
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder={inlineContext ? `Comment on line ${inlineContext.lineNumber}...` : 'Add a comment...'}
          rows={2}
          disabled={disabled || loading}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSubmit(e as any) }}
          className="flex-1 bg-transparent text-sm text-white/80 placeholder:text-white/20 font-mona resize-none focus:outline-none leading-relaxed"
        />
        <div className="flex items-center gap-1.5 shrink-0 pb-0.5">
          <button type="button" onClick={() => setIsCode(v => !v)}
            className={cn('p-1.5 rounded-md transition-all', isCode ? 'bg-blue-500/20 text-blue-400' : 'text-white/20 hover:text-white/50')}
            title="Toggle code block"
          >
            <Code2 className="w-3.5 h-3.5" />
          </button>
          <button type="submit" disabled={!body.trim() || loading}
            className="p-1.5 rounded-md bg-purple-600 hover:bg-purple-500 disabled:opacity-30 disabled:cursor-not-allowed text-white transition-all"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
      <p className="text-[9px] text-white/20 font-mona pl-1">⌘↵ to submit</p>
    </form>
  )
})
