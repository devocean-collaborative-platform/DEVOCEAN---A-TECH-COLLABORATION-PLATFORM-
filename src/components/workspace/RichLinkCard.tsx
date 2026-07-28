"use client"

import React, { memo } from 'react'
import { Link2, Github, Youtube, Video, Film, ExternalLink, Play } from 'lucide-react'
import { classifyUrl } from '@/lib/chat/classifyUrl'
import type { DecryptedMessage } from '@/types/message.types'

// ─── Link Icon Helper ────────────────────────────────────────────────────────

function LinkIcon({ type, url }: { type: string | null; url?: string }) {
  let activeType = type
  if ((!activeType || activeType === 'generic') && url) {
    activeType = classifyUrl(url)
  }

  if (!activeType) return <Link2 className="w-4 h-4 text-white/40" />
  const t = activeType.toLowerCase()
  if (t.startsWith('github')) return <Github className="w-4 h-4 text-white/70" />
  if (t === 'youtube') return <Youtube className="w-4 h-4 text-[#FF0000]" />
  if (['zoom', 'meet', 'teams', 'whereby', 'meeting'].includes(t)) return <Video className="w-4 h-4 text-[#2D8CFF]" />
  if (t === 'loom') return <Film className="w-4 h-4 text-[#625df5]" />
  if (t === 'figma') return <span className="text-[#F24E1E] font-bold text-sm">F</span>
  return <Link2 className="w-4 h-4 text-white/40" />
}

// ─── Safe hostname extractor ─────────────────────────────────────────────────

function getSafeHostname(urlStr: string): string {
  try {
    return new URL(urlStr).hostname
  } catch {
    return urlStr.replace(/^https?:\/\//i, '').split('/')[0] || 'link'
  }
}

// ─── Props ───────────────────────────────────────────────────────────────────

interface RichLinkCardProps {
  msg: DecryptedMessage
  sharedLinkTitle?: string | null
}

// ─── Component ───────────────────────────────────────────────────────────────

export const RichLinkCard = memo(function RichLinkCard({ msg, sharedLinkTitle }: RichLinkCardProps) {
  let linkUrl = msg.link_url
  let linkType = msg.link_type as string | null

  // Fallback classification if missing
  if ((!linkType || linkType === 'generic') && linkUrl) {
    linkType = classifyUrl(linkUrl)
  }

  if (!linkType || !linkUrl) return null

  // Meeting / Video Call Cards
  if (['zoom', 'meet', 'teams', 'whereby', 'video_call', 'video'].some(t => linkType!.includes(t))) {
    const labels: Record<string, string> = {
      zoom: 'Zoom Call',
      meet: 'Google Meet',
      teams: 'MS Teams',
      whereby: 'Whereby',
      video_call: 'Video Workspace',
      video: 'Live Video'
    }

    return (
      <div className="mt-2.5 bg-white/3 border border-white/5 rounded-lg p-2.5 md:p-3 group hover:bg-white/5 transition-all w-[220px] md:w-[260px] max-w-full">
        <div className="flex items-center gap-2.5 mb-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#2D8CFF]/20 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
            <Video className="w-4 h-4 text-[#2D8CFF]" />
          </div>
          <div className="min-w-0">
            <h4 className="font-lexend font-bold text-[14px] text-white tracking-tight">{labels[linkType] ?? 'Video Call'}</h4>
            <p className="font-mona text-[11px] text-white/40 truncate">{getSafeHostname(linkUrl)}</p>
          </div>
        </div>
        <a
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2 bg-[#2D8CFF] hover:bg-[#2D8CFF]/90 text-white rounded-lg font-lexend font-bold text-[12px] transition-all"
        >
          Join Now ↗
        </a>
      </div>
    )
  }

  // GitHub Cards
  if (['github_pr', 'github_repo', 'github'].includes(linkType)) {
    const isPR = linkType === 'github_pr'
    return (
      <div className="mt-2.5 bg-white/3 border border-white/5 rounded-lg p-2.5 md:p-3 group hover:bg-white/5 transition-all w-[220px] md:w-[260px] max-w-full">
        <div className="flex items-center gap-2.5 mb-2.5">
          <div className="w-9 h-9 rounded-lg bg-white/10 text-white flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
            <Github className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-lexend font-bold text-[14px] text-white tracking-tight">
              {isPR ? 'Pull Request' : 'GitHub Resource'}
            </h4>
            <p className="font-mona text-[11px] text-white/40 truncate">{getSafeHostname(linkUrl)}</p>
          </div>
        </div>
        <a
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg font-lexend font-bold text-[12px] transition-all border border-white/5"
        >
          Open Repository <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    )
  }

  // YouTube Cards
  if (linkType === 'youtube') {
    return (
      <div className="mt-2.5 bg-white/3 border border-white/5 rounded-lg p-2.5 md:p-3 group hover:bg-white/5 transition-all w-[220px] md:w-[260px] max-w-full">
        <div className="flex items-center gap-2.5 mb-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#FF0000]/20 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
            <Youtube className="w-4 h-4 text-[#FF0000]" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-lexend font-bold text-[14px] text-white tracking-tight">YouTube Video</h4>
            <p className="font-mona text-[11px] text-white/40 truncate">{getSafeHostname(linkUrl)}</p>
          </div>
        </div>
        <a
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2 bg-[#FF0000] hover:bg-[#FF0000]/90 text-white rounded-lg font-lexend font-bold text-[12px] transition-all"
        >
          Watch Video <Play className="w-3 h-3 fill-current" />
        </a>
      </div>
    )
  }

  // Loom Cards
  if (linkType === 'loom') {
    return (
      <div className="mt-2.5 bg-white/3 border border-white/5 rounded-lg p-2.5 md:p-3 group hover:bg-white/5 transition-all w-[220px] md:w-[260px] max-w-full">
        <div className="flex items-center gap-2.5 mb-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#625df5]/20 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
            <Play className="w-4 h-4 text-[#625df5] fill-current" />
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="font-lexend font-bold text-[14px] text-white tracking-tight">Loom Recap</h4>
            <p className="font-mona text-[11px] text-white/40 truncate">{getSafeHostname(linkUrl)}</p>
          </div>
        </div>
        <a
          href={linkUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2 bg-[#625df5] hover:bg-[#625df5]/90 text-white rounded-lg font-lexend font-bold text-[12px] transition-all"
        >
          Watch Space <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    )
  }

  // Default Fallback
  return (
    <a href={linkUrl} target="_blank" rel="noopener noreferrer"
      className="mt-2.5 inline-flex flex-col gap-2.5 bg-[#2D8CFF] hover:bg-[#2D8CFF]/90 rounded-lg p-2.5 md:p-3 group transition-all w-[240px] md:w-[280px] max-w-full"
    >
      <div className="flex items-start gap-2.5 w-full">
        <div className="w-9 h-9 rounded-lg bg-black/20 flex items-center justify-center shrink-0">
          <LinkIcon type={linkType} url={linkUrl} />
        </div>
        <div className="flex flex-col min-w-0 flex-1 overflow-hidden pt-0.5">
          <span className="font-lexend font-bold text-[13px] text-white group-hover:text-white truncate">
            {sharedLinkTitle || getSafeHostname(linkUrl)}
          </span>
          <span className="font-mona text-[11px] text-white/80 line-clamp-3 break-all whitespace-normal mt-0.5 leading-tight">
            {linkUrl}
          </span>
        </div>
        <ExternalLink className="w-4 h-4 text-white/70 group-hover:text-white transition-colors shrink-0 mt-1" />
      </div>
    </a>
  )
})
