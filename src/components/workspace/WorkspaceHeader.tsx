'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Settings, Users, MessageSquare, Clock, MoreVertical, ScrollText, Archive, Settings2, Share2 } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { cn } from '@/lib/utils/cn'
import type { WorkspaceHeaderProps } from './types'
import { ActivityLogModal } from './ActivityLogModal'
import { WorkspaceSettingsModal } from './WorkspaceSettingsModal'

export function WorkspaceHeader({ 
  workspace, 
  members, 
  myRole,
  daysUntilRenewal
}: WorkspaceHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const searchParams = useSearchParams()
  const menuRef = useRef<HTMLDivElement>(null)

  // Auto-open settings if redirected back from GitHub
  useEffect(() => {
    if (searchParams.get('github_connected') === 'true') {
      setSettingsOpen(true)
    }
  }, [searchParams])

  // Close menu when clicking outside
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const ownerMem = members.find((m) => m.role === 'owner')
  const ownerName = ownerMem?.users?.full_name || 'Unknown'
  const isOwner = myRole === 'owner'

  const isPending = workspace.workspace_status === 'pending'
  const isCompleted = workspace.workspace_status === 'completed'

  const statusColor = isPending
    ? 'text-amber-400 bg-amber-400/10 border-amber-400/20'
    : isCompleted
    ? 'text-blue-400 bg-blue-400/10 border-blue-400/20'
    : 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'

  const statusDot = isPending
    ? 'bg-amber-400'
    : isCompleted
    ? 'bg-blue-400'
    : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]'

  const created = new Date(workspace.created_at)
  const now = new Date()
  const diffDays = Math.max(1, Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)))
  const weeks = Math.max(1, Math.ceil(diffDays / 7))

  const handleArchive = async () => {
    setMenuOpen(false)
    if (!confirm('Are you sure you want to archive this team? This action cannot be undone.')) return
    try {
      await fetch(`/api/workspaces/${workspace.id}/archive`, { method: 'POST' })
      window.location.href = '/active-team'
    } catch {
      alert('Failed to archive team.')
    }
  }

  const handleRestore = async () => {
    setMenuOpen(false)
    try {
      const res = await fetch(`/api/workspaces/${workspace.id}/restore`, { method: 'POST' })
      if (!res.ok) throw new Error()
      window.location.reload()
    } catch {
      alert('Failed to restore team.')
    }
  }

  return (
    <>
      <div className="h-24 shrink-0 bg-[#1b1b20] border-b border-white/5 flex flex-col justify-between px-4 sm:px-8 z-10 relative">
        <div className="flex-1 flex items-center justify-between py-2">
          {/* Title & Info */}
          <div className="flex flex-col gap-0.5 text-left items-start">
            <h1 className="text-xl font-bold font-mona text-white">{workspace.name}</h1>
            <div className="text-[13px] text-white/50 font-mona flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1">
                Owner: <span className="text-white/80 font-semibold">{ownerName}</span>
              </span>
              <span className="w-1 h-1 rounded-full bg-white/10" />
              <span className="flex items-center gap-1">
                Role: <span className="text-white/80 font-semibold capitalize">{myRole}</span>
              </span>
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex items-center gap-4">
            {/* Status */}
            <div className={cn('hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full border bg-[#1b1b20] shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)]', statusColor)}>
              <span className={cn('w-1.5 h-1.5 rounded-full', statusDot)} />
              <span className="text-[11px] font-bold font-mona tracking-widest uppercase">
                {workspace.workspace_status}
              </span>
            </div>

            <div className="hidden sm:block h-8 w-px bg-white/10 mx-2" />

            <button
              onClick={() => {
                const url = window.location.href;
                navigator.clipboard.writeText(url);
                alert('Workspace link copied to clipboard!');
              }}
              title="Share Workspace Link"
              className="w-10 h-10 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] flex items-center justify-center text-white/50 hover:text-white transition-all duration-300"
            >
              <Share2 className="w-5 h-5" />
            </button>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="w-10 h-10 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] flex items-center justify-center text-white/50 hover:text-white transition-all duration-300"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-12 z-50 w-52 bg-[#1b1b20] border border-white/10 rounded-xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
                  <button
                    onClick={() => { setMenuOpen(false); setSettingsOpen(true) }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-mona text-white/70 hover:text-white hover:bg-white/5 transition-all text-left"
                  >
                    <Settings2 className="w-4 h-4 text-white/40" />
                    Workspace Settings
                  </button>
                  <button
                    onClick={() => { setMenuOpen(false); setLogOpen(true) }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-mona text-white/70 hover:text-white hover:bg-white/5 transition-all text-left"
                  >
                    <ScrollText className="w-4 h-4 text-white/40" />
                    Activity Log
                  </button>
                  <div className="h-px bg-white/5 mx-4" />
                  {isOwner && (
                    workspace.workspace_status === 'archived' ? (
                      <button
                        onClick={handleRestore}
                        className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-mona text-green-400/80 hover:text-green-400 hover:bg-green-500/5 transition-all text-left"
                      >
                        <Archive className="w-4 h-4" />
                        Restore Team
                      </button>
                    ) : (
                      <button
                        onClick={handleArchive}
                        className="w-full flex items-center gap-3 px-4 py-3 text-[13px] font-mona text-orange-400/80 hover:text-orange-400 hover:bg-orange-500/5 transition-all text-left"
                      >
                        <Archive className="w-4 h-4" />
                        Archive Team
                      </button>
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Search Bar Placeholder or Space */}
        <div className="flex-1 max-w-xl hidden md:block" />
      </div>

      {/* Modals */}
      <ActivityLogModal
        isOpen={logOpen}
        onClose={() => setLogOpen(false)}
        workspaceId={workspace.id}
        workspaceName={workspace.name}
      />

      <WorkspaceSettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        workspace={workspace}
        myRole={myRole}
      />
    </>
  )
}

