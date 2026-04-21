'use client'

import React from 'react'
import { Settings, Users, MessageSquare, Clock } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import type { WorkspaceHeaderProps } from './types'

export function WorkspaceHeader({ workspace, members, myRole }: WorkspaceHeaderProps) {
  // Try to find the owner so we can display their name
  const ownerMem = members.find((m) => m.role === 'owner')
  const ownerName = ownerMem?.users?.full_name || 'Unknown'

  // Determine status styles
  const isPending = workspace.workspace_status === 'pending'
  const isCompleted = workspace.workspace_status === 'completed'
  const isActive = workspace.workspace_status === 'active'

  const statusColor = isPending ? 'text-amber-400 bg-amber-400/10 border-amber-400/20' 
    : isCompleted ? 'text-blue-400 bg-blue-400/10 border-blue-400/20' 
    : 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'

  const statusDot = isPending ? 'bg-amber-400' 
    : isCompleted ? 'bg-blue-400' 
    : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]'

  // Basic calculation for "weeks active". Normally you'd use date-fns.
  // For UI sake, if the creation date is known, we can do rough Math.
  const created = new Date(workspace.created_at)
  const now = new Date()
  const diffDays = Math.max(1, Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24)))
  const weeks = Math.max(1, Math.ceil(diffDays / 7))

  return (
    <div className="h-24 shrink-0 bg-[#1b1b20] border-b border-white/5 flex items-center justify-between px-8 z-10 relative">
      
      {/* Title & Info */}
      <div className="flex flex-col gap-1.5">
        <h1 className="text-xl font-bold font-mona text-white">
          {workspace.name}
        </h1>
        <p className="text-[13px] text-white/50 font-mona flex items-center gap-1.5 flex-wrap">
          <span>Owner: <strong className="text-white/80 font-semibold">{ownerName}</strong></span>
          <span className="w-1 h-1 rounded-full bg-white/20" />
          <span>Your Role: <strong className="text-white/80 font-semibold capitalize">{myRole}</strong></span>
          <span className="w-1 h-1 rounded-full bg-white/20" />
          <span className="capitalize">{workspace.tech_domain.replace(/-/g, ' ')} ({workspace.project_type.replace(/_/g, ' ')})</span>
        </p>
      </div>

      {/* Stats Bar */}
      <div className="flex items-center gap-4">
        
        {/* Status */}
        <div className={cn("flex items-center gap-2 px-3 py-1.5 rounded-full border bg-[#1b1b20] shadow-[inset_1px_1px_3px_rgba(0,0,0,0.4)]", statusColor)}>
          <span className={cn("w-1.5 h-1.5 rounded-full", statusDot)} />
          <span className="text-[11px] font-bold font-mona tracking-widest uppercase">
            {workspace.workspace_status}
          </span>
        </div>

        <div className="h-8 w-px bg-white/10 mx-2" />

        {/* Stats */}
        <div className="flex items-center gap-6 text-[12px] font-bold font-mona text-white/50 uppercase tracking-widest">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-white/30" />
            <span>{weeks} Week{weeks !== 1 ? 's' : ''}</span>
          </div>
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-white/30" />
            <span>{workspace.message_count} Messages</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-white/30" />
            <span>{members.length} Member{members.length !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="h-8 w-px bg-white/10 mx-2" />

        {/* Settings button */}
        <button className="w-10 h-10 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[4px_4px_8px_rgba(0,0,0,0.5),-4px_-4px_8px_rgba(255,255,255,0.01)] flex items-center justify-center text-white/50 hover:text-white transition-all duration-300">
          <Settings className="w-5 h-5" />
        </button>

      </div>

    </div>
  )
}
