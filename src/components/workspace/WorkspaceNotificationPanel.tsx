'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Bell, X, CheckCheck, Loader2, Clipboard, GitPullRequest, FileCode2, Lightbulb, FileText, ListTodo, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { formatDistanceToNow } from 'date-fns'
import { toast } from 'sonner'

// ── Types ─────────────────────────────────────────────────────────────────────
interface NotifActor {
  id: string
  full_name: string
  avatar_url: string | null
}

interface WsNotification {
  id: string
  workspace_id: string
  actor_id: string | null
  type: string
  title: string
  body: string
  metadata: Record<string, any>
  reference_id: string | null
  reference_type: string | null
  created_at: string
  actor?: NotifActor | null
}

interface Props {
  workspaceId: string
}

// ── Icon map by notification type ─────────────────────────────────────────────
function NotifIcon({ type, className }: { type: string; className?: string }) {
  const base = cn('w-4 h-4 flex-shrink-0', className)
  if (type === 'task_created')            return <ListTodo className={cn(base, 'text-blue-400')} />
  if (type === 'suggestion_created')      return <Lightbulb className={cn(base, 'text-amber-400')} />
  if (type === 'code_review_created')     return <FileCode2 className={cn(base, 'text-purple-400')} />
  if (type === 'pr_raised')              return <GitPullRequest className={cn(base, 'text-green-400')} />
  if (type === 'legal_document_uploaded') return <FileText className={cn(base, 'text-cyan-400')} />
  if (type === 'resource_uploaded')       return <Clipboard className={cn(base, 'text-orange-400')} />
  return <Bell className={cn(base, 'text-white/40')} />
}

// ── Assignees mini-list ───────────────────────────────────────────────────────
function AssigneeChips({ assignees }: { assignees: Array<{ full_name: string; avatar_url: string | null }> }) {
  if (!assignees || assignees.length === 0) return null
  return (
    <div className="flex items-center gap-1 flex-wrap mt-1">
      {assignees.slice(0, 4).map((a, i) => (
        <span key={i} className="flex items-center gap-1 bg-white/5 rounded-full px-2 py-0.5 text-[10px] text-white/60">
          {a.avatar_url ? (
            <img src={a.avatar_url} alt="" className="w-3.5 h-3.5 rounded-full object-cover" />
          ) : (
            <span className="w-3.5 h-3.5 rounded-full bg-white/10 flex items-center justify-center text-[8px] font-bold text-white/40">
              {a.full_name?.charAt(0) ?? '?'}
            </span>
          )}
          {a.full_name}
        </span>
      ))}
      {assignees.length > 4 && (
        <span className="text-[10px] text-white/30">+{assignees.length - 4} more</span>
      )}
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────
export function WorkspaceNotificationPanel({ workspaceId }: Props) {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<WsNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [isPermanentlyDeleted, setIsPermanentlyDeleted] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const pollingRef = useRef<NodeJS.Timeout | null>(null)

  // ── Fetch notifications ──────────────────────────────────────────────────
  const fetchNotifications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/notifications`)
      if (!res.ok) return
      const data = await res.json()
      setNotifications(data.notifications ?? [])
      setUnreadCount(data.unread_count ?? 0)
    } catch {
      // silent fail
    } finally {
      if (!silent) setLoading(false)
    }
  }, [workspaceId])

  // Initial load + polling every 30s
  useEffect(() => {
    fetchNotifications()
    pollingRef.current = setInterval(() => fetchNotifications(true), 30_000)
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current)
    }
  }, [fetchNotifications])

  // Close panel on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // ── Clear all ────────────────────────────────────────────────────────────
  const handleClearAll = async () => {
    setClearing(true)
    try {
      await fetch(`/api/workspaces/${workspaceId}/notifications`, { method: 'DELETE' })
      setUnreadCount(0)
      setNotifications([]) // Immediately clear from UI
      setIsPermanentlyDeleted(true)
      toast.success('Workspace notifications have been deleted permanently.')
    } catch {
      // silent
    } finally {
      setClearing(false)
    }
  }

  // ── Render single notification row ───────────────────────────────────────
  function NotifRow({ n, isNew }: { n: WsNotification; isNew: boolean }) {
    const actor = n.actor
    const meta = n.metadata ?? {}

    // Collect assignees from metadata (tasks, code reviews)
    const assignees: Array<{ full_name: string; avatar_url: string | null }> =
      meta.assignees ?? meta.reviewers ?? []

    return (
      <div className={cn(
        'flex gap-3 p-3 rounded-xl transition-all border',
        isNew
          ? 'bg-white/[0.05] border-white/10'
          : 'bg-transparent border-transparent hover:bg-white/[0.03]'
      )}>
        {/* Actor avatar */}
        <div className="flex-shrink-0 mt-0.5">
          {actor?.avatar_url ? (
            <img
              src={actor.avatar_url}
              alt={actor.full_name}
              className="w-8 h-8 rounded-full object-cover ring-1 ring-white/10"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-[11px] font-bold text-white/50 ring-1 ring-white/10">
              {actor?.full_name?.charAt(0) ?? '?'}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Type icon + title */}
          <div className="flex items-start gap-2">
            <NotifIcon type={n.type} className="mt-0.5" />
            <p className="text-[12px] font-lexend font-semibold text-white/90 leading-snug">
              {n.title}
            </p>
            {isNew && (
              <span className="ml-auto flex-shrink-0 w-2 h-2 rounded-full bg-[#625DF5] mt-1" />
            )}
          </div>

          {/* Body description */}
          <p className="text-[11px] font-mona text-white/50 mt-1 leading-relaxed">
            {n.body}
          </p>

          {/* Assignee chips (tasks, reviews) */}
          {assignees.length > 0 && <AssigneeChips assignees={assignees} />}

          {/* Timestamp */}
          <p className="text-[10px] font-mona text-white/25 mt-1.5 uppercase tracking-widest">
            {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
          </p>
        </div>
      </div>
    )
  }

  // ── Determine which notifications are "new" (after cleared_at) ───────────
  // We reuse unreadCount but need to know which are new visually
  const newIds = new Set(notifications.slice(0, unreadCount).map((n) => n.id))

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={() => {
          setOpen((o) => !o)
          if (!open) fetchNotifications()
        }}
        title="Workspace Notifications"
        className="relative w-7 h-7 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 transition-all duration-200"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            className={cn(
              'absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full',
              'bg-[#625DF5] text-white text-[9px] font-bold font-lexend',
              'flex items-center justify-center shadow-lg shadow-[#625DF5]/40',
              'animate-in zoom-in-50 duration-200'
            )}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Panel */}
      {open && (
        <div className="fixed inset-x-2 top-20 sm:absolute sm:inset-x-auto sm:right-0 sm:top-9 z-50 w-auto sm:w-[380px] bg-black border border-white/10 rounded-md shadow-[0_8px_30px_rgb(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.1)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#625DF5]" />
              <span className="text-[13px] font-lexend font-bold text-white tracking-tight">
                Workspace Activity
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#625DF5]/20 text-[10px] font-bold text-[#625DF5] font-lexend">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleClearAll}
                  disabled={clearing}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mona text-white/40 hover:text-white hover:bg-white/5 transition-all disabled:opacity-50"
                  title="Mark all as read"
                >
                  {clearing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCheck className="w-3.5 h-3.5" />
                  )}
                  Clear all
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-white/30 hover:text-white hover:bg-white/5 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div className="overflow-y-auto max-h-[480px] custom-scrollbar">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-5 h-5 text-white/30 animate-spin" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3 px-6 text-center">
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-1">
                  {isPermanentlyDeleted ? <CheckCheck className="w-5 h-5 text-emerald-400/80" /> : <Bell className="w-5 h-5 text-white/20" />}
                </div>
                <div>
                  <p className="text-[13px] font-lexend font-semibold text-white/60">
                    {isPermanentlyDeleted ? 'Notifications cleared' : 'All caught up!'}
                  </p>
                  <p className="text-[11px] font-mona text-white/30 mt-1 leading-relaxed">
                    {isPermanentlyDeleted 
                      ? 'Workspace notifications have been deleted permanently from your view.' 
                      : 'Workspace activity will appear here when it happens.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 space-y-1">
                {notifications.map((n) => (
                  <NotifRow key={n.id} n={n} isNew={newIds.has(n.id)} />
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-4 py-2.5 border-t border-white/5 flex items-center justify-between">
              <p className="text-[10px] font-mona text-white/20 uppercase tracking-widest">
                🔒 Visible to workspace members only
              </p>
              <span className="text-[10px] text-white/20 font-mona">{notifications.length} total</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
