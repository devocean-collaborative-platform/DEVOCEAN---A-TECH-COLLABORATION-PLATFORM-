'use client'
// src/features/github-activity/components/PRDiffViewer.tsx

import React, { useState, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileCode2, Loader2, Plus, Minus } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { prService } from '../services/prService'
import { MAX_DIFF_LINES_SHOWN } from '../constants'
import type { DiffFile } from '../types'

interface Props {
  workspaceId: string
  prNumber: number
  onLineClick?: (filePath: string, lineNumber: number) => void
}

function DiffLine({ line, index, filePath, onLineClick }: {
  line: string; index: number; filePath: string; onLineClick?: (f: string, n: number) => void
}) {
  const isAdd = line.startsWith('+')
  const isDel = line.startsWith('-')
  const isHunk = line.startsWith('@@')

  return (
    <div
      onClick={() => onLineClick && !isHunk && onLineClick(filePath, index + 1)}
      className={cn(
        'flex items-start gap-2 px-3 py-0.5 font-mono text-[10px] leading-relaxed whitespace-pre group',
        isAdd  && 'bg-emerald-500/10 text-emerald-400',
        isDel  && 'bg-red-500/10 text-red-400',
        isHunk && 'bg-blue-500/5 text-blue-400/70',
        !isAdd && !isDel && !isHunk && 'text-white/40',
        onLineClick && !isHunk && 'cursor-pointer hover:bg-white/5'
      )}
    >
      <span className="w-8 shrink-0 text-right text-white/20 select-none">{index + 1}</span>
      <span className="flex-1 overflow-x-auto">{line}</span>
    </div>
  )
}

function FilePanel({ file, onLineClick }: { file: DiffFile; onLineClick?: Props['onLineClick'] }) {
  const lines = (file.patch ?? '').split('\n').slice(0, MAX_DIFF_LINES_SHOWN)

  return (
    <div className="bg-[#050505] border border-white/[0.06] rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#0d0d0d] border-b border-white/[0.04]">
        <div className="flex items-center gap-2 overflow-hidden">
          <FileCode2 className="w-3.5 h-3.5 text-white/40 shrink-0" />
          <span className="font-mono text-[11px] text-white/70 truncate">{file.filename}</span>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs shrink-0">
          {file.additions > 0 && <span className="text-emerald-400 flex items-center gap-0.5"><Plus className="w-3 h-3" />{file.additions}</span>}
          {file.deletions > 0 && <span className="text-red-400 flex items-center gap-0.5"><Minus className="w-3 h-3" />{file.deletions}</span>}
        </div>
      </div>
      {file.patch ? (
        <div className="overflow-x-auto max-h-80 overflow-y-auto custom-scrollbar">
          {lines.map((line, i) => (
            <DiffLine key={i} line={line} index={i} filePath={file.filename} onLineClick={onLineClick} />
          ))}
          {(file.patch ?? '').split('\n').length > MAX_DIFF_LINES_SHOWN && (
            <p className="px-4 py-2 text-[10px] text-white/20 font-mona italic">
              Diff truncated at {MAX_DIFF_LINES_SHOWN} lines. View full diff on GitHub.
            </p>
          )}
        </div>
      ) : (
        <p className="px-4 py-3 text-[11px] text-white/30 font-mona italic">Binary or large file — diff not available.</p>
      )}
    </div>
  )
}

export const PRDiffViewer = React.memo(function PRDiffViewer({ workspaceId, prNumber, onLineClick }: Props) {
  const [activeFile, setActiveFile] = useState<string | null>(null)

  const { data: diff, isLoading, error } = useQuery({
    queryKey: ['pr-diff', workspaceId, prNumber],
    queryFn: () => prService.getPRDiff(workspaceId, prNumber),
    staleTime: 60_000,
  })

  if (isLoading) return (
    <div className="flex items-center justify-center py-12 text-white/30">
      <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading diff...
    </div>
  )

  if (error || !diff) return (
    <p className="text-center py-8 text-white/30 text-sm font-mona">Could not load diff.</p>
  )

  const displayFiles = activeFile ? diff.files.filter(f => f.filename === activeFile) : diff.files

  return (
    <div className="space-y-3">
      {/* File tab bar */}
      {diff.files.length > 1 && (
        <div className="flex gap-1.5 flex-wrap">
          <button onClick={() => setActiveFile(null)}
            className={cn('px-3 py-1 rounded-md text-[10px] font-mono transition-all',
              !activeFile ? 'bg-white/10 text-white' : 'bg-white/[0.03] text-white/40 hover:text-white/70'
            )}
          >All files ({diff.files.length})</button>
          {diff.files.map(f => (
            <button key={f.filename} onClick={() => setActiveFile(f.filename)}
              className={cn('px-3 py-1 rounded-md text-[10px] font-mono truncate max-w-[140px] transition-all',
                activeFile === f.filename ? 'bg-blue-500/20 text-blue-400' : 'bg-white/[0.03] text-white/40 hover:text-white/70'
              )}
            >{f.filename.split('/').pop()}</button>
          ))}
        </div>
      )}

      {/* Diff panels */}
      <div className="space-y-3">
        {displayFiles.map(file => (
          <FilePanel key={file.filename} file={file} onLineClick={onLineClick} />
        ))}
      </div>
    </div>
  )
})
