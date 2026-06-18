'use client'

import React, { useEffect, useState } from 'react'
import {
  X,
  UserPlus,
  LogOut,
  Crown,
  Calendar,
  Clock,
  Loader2,
  ScrollText,
  Archive,
  Settings2,
} from 'lucide-react'

interface ActivityEntry {
  id: string
  type: 'joined' | 'left' | 'removed' | 'ownership_transferred' | 'archived' | 'edited'
  user_name: string
  user_avatar: string | null
  at: string
  by_name?: string // for removed-by or archived-by
}

interface ActivityLogData {
  owner_name: string
  created_at: string
  events: ActivityEntry[]
}

interface ActivityLogModalProps {
  isOpen: boolean
  onClose: () => void
  workspaceId: string
  workspaceName: string
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

const EVENT_META: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  joined: { label: 'Joined the team', icon: UserPlus, color: '#22c55e' },
  left: { label: 'Left the team', icon: LogOut, color: '#f87171' },
  removed: { label: 'Was removed', icon: LogOut, color: '#fb923c' },
  ownership_transferred: { label: 'Became owner', icon: Crown, color: '#a78bfa' },
  archived: { label: 'Archived the team', icon: Archive, color: '#fca5a5' },
  edited: { label: 'Edited workspace', icon: Settings2, color: '#60a5fa' },
}

export function ActivityLogModal({ isOpen, onClose, workspaceId, workspaceName }: ActivityLogModalProps) {
  const [data, setData] = useState<ActivityLogData | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setLoading(true)
    fetch(`/api/workspaces/${workspaceId}/activity-log`)
      .then((r) => {
        if (!r.ok) throw new Error('Activity log not found')
        return r.json()
      })
      .then((d) => setData(d))
      .catch(() => {
        // Silently fail to avoid exposing sensitive errors in the console
      })
      .finally(() => setLoading(false))
  }, [isOpen, workspaceId])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="relative w-full max-w-md bg-[#111114] border border-white/10 rounded-2xl shadow-[0_0_60px_rgba(0,0,0,0.8)] overflow-hidden"
        style={{ maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-[#1b1b20] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
              <ScrollText className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-white font-mona">Activity Log</h2>
              <p className="text-[11px] text-white/40 font-mona">{workspaceName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 flex items-center justify-center text-white/50 hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-6">
          {loading && (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 text-white/30 animate-spin" />
            </div>
          )}

          {!loading && data && (
            <>
              {/* Team Meta */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)]">
                  <div className="flex items-center gap-2 mb-2">
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest font-mona">Owner</span>
                  </div>
                  <p className="text-[13px] font-bold text-white font-mona truncate">{data.owner_name}</p>
                </div>
                <div className="p-4 rounded-xl bg-[#1b1b20] border border-white/5 shadow-[inset_2px_2px_5px_rgba(0,0,0,0.4)]">
                  <div className="flex items-center gap-2 mb-2">
                    <Calendar className="w-3.5 h-3.5 text-sky-400" />
                    <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest font-mona">Created</span>
                  </div>
                  <p className="text-[12px] font-bold text-white font-mona">{formatDate(data.created_at)}</p>
                </div>
              </div>

              {/* Events Timeline */}
              <div>
                <h3 className="text-[10px] font-bold text-white/30 uppercase tracking-widest font-mona mb-4">
                  Member Activity
                </h3>

                {data.events.length === 0 && (
                  <p className="text-[13px] text-white/30 font-mona text-center py-6">
                    No member activity recorded yet.
                  </p>
                )}

                <div className="space-y-3">
                  {data.events.filter((e, index, self) =>
                    index === self.findIndex((t) => (
                      t.user_name === e.user_name && t.type === e.type
                    ))
                  ).map((e) => {
                    const meta = EVENT_META[e.type] ?? EVENT_META.joined
                    const Icon = meta.icon
                    return (
                      <div
                        key={e.id}
                        className="flex items-start gap-3 p-3 rounded-xl bg-[#1b1b20] border border-white/5 hover:border-white/10 transition-all"
                      >
                        {/* Icon */}
                        <div
                          className="mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                          style={{ background: `${meta.color}15`, border: `1px solid ${meta.color}30` }}
                        >
                          <Icon className="w-3.5 h-3.5" style={{ color: meta.color }} />
                        </div>

                        {/* Text */}
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-semibold text-white font-mona truncate">
                            {e.user_name}
                          </p>
                          <p className="text-[11px] text-white/40 font-mona">{meta.label}</p>
                          {e.by_name && (
                            <p className="text-[11px] text-white/30 font-mona">by {e.by_name}</p>
                          )}
                        </div>

                        {/* Time */}
                        <div className="flex items-center gap-1 text-[10px] text-white/30 font-mona shrink-0">
                          <Clock className="w-3 h-3" />
                          {timeAgo(e.at)}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

