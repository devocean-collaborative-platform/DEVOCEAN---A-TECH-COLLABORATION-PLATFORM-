'use client'
// src/features/github-activity/components/GitConfigCard.tsx

import React, { useCallback, useState } from 'react'
import { Copy, Check, Terminal } from 'lucide-react'

interface GitConfigCardProps {
  name: string
  email: string
}

function CopyLine({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }, [value])

  return (
    <div className="flex items-center justify-between gap-3 bg-[#050505] border border-white/[0.06] rounded-md px-4 py-3 group">
      <div className="min-w-0">
        <p className="text-[9px] font-jetbrains text-white/30 uppercase tracking-widest mb-1">{label}</p>
        <code className="text-[11px] font-mono text-emerald-400 truncate block">{value}</code>
      </div>
      <button
        onClick={handleCopy}
        className="shrink-0 p-2 rounded-md bg-white/5 hover:bg-emerald-500/10 border border-white/5 hover:border-emerald-500/20 transition-all"
        title="Copy to clipboard"
      >
        {copied
          ? <Check className="w-3.5 h-3.5 text-emerald-400" />
          : <Copy className="w-3.5 h-3.5 text-white/30 group-hover:text-white/60" />
        }
      </button>
    </div>
  )
}

export const GitConfigCard = React.memo(function GitConfigCard({ name, email }: GitConfigCardProps) {
  return (
    <div className="mt-5 space-y-3 p-4 rounded-md bg-[#0a0a0a] border border-emerald-500/20 shadow-[0_0_30px_rgba(52,211,153,0.05)]">
      <div className="flex items-center gap-2 mb-3">
        <Terminal className="w-4 h-4 text-emerald-400" />
        <p className="text-xs font-lexend font-normal text-white">Run these in your project terminal</p>
      </div>
      <CopyLine label="Set verified name" value={`git config --local user.name "${name}"`} />
      <CopyLine label="Set verified email" value={`git config --local user.email "${email}"`} />
      <p className="text-[10px] font-mona text-white/30 leading-relaxed pt-1">
        These commands stamp every commit with your verified DevOcean identity for full accountability.
      </p>
    </div>
  )
})
