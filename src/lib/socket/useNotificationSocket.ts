'use client'

// ─────────────────────────────────────────────────────────────────────────────
// src/lib/socket/useNotificationSocket.ts
//
// Drop-in replacement for useNotifications.ts (Supabase Realtime version).
//
// Differences from old hook:
// - Listens on Socket.IO 'notification:new' events instead of Supabase channels.
// - Keeps the polling fallback (unchanged logic) as a reliability backstop.
// - All toast logic, store updates, and seenIds deduplication are identical.
// - isConnected now reflects Socket.IO connection state.
// - No Supabase channel teardown complexity — socket handles reconnect.
//
// What is NOT changed:
// - NotificationRow type, toNotification mapper, showToast logic.
// - useNotificationStore interactions.
// - Polling fallback — identical to before.
// - seenIds deduplication logic.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import { useSocketContext } from '@/providers/SocketProvider'
import { useNotificationStore } from '@/store/useNotificationStore'
import type { NotificationType } from '@/types/notification.types'

// ─── DB Row type (identical to Supabase version) ─────────────────────────────

interface NotificationRow {
  id: string
  user_id: string
  sender_id?: string
  type: string
  message: string
  reference_id?: string | null
  reference_type?: string | null
  is_read: boolean
  read_at?: string | null
  created_at: string
  action_data?: Record<string, unknown> | null
}

interface NotificationActionData {
  sender_id?: string
  workspace_id?: string
  workspace_name?: string
  sender_name?: string
  sender_avatar?: string
  sender_role?: string
  sender_username?: string
  sender_domain?: string
  project_title?: string
  project_purpose?: string
  follower_name?: string
  follower_uuid?: string
  follower_id?: string
  receiver_role?: string
  opinion_title?: string
  comment_body?: string
  receiver_name?: string
  receiver_avatar?: string
  rejection_reason?: string
  doc_type?: string
  meta_count?: number
  request_id?: string
  reason?: string
  comment_id?: string
  payment_amount?: number | null
  payment_type?: string | null
  sender_message?: string
  direct_message?: string
  workspace_role?: string
  button_text?: string
}

function parseActionData(row: NotificationRow): NotificationActionData {
  if (!row.action_data) return {}
  try {
    if (typeof row.action_data === 'string') return JSON.parse(row.action_data as string)
    return row.action_data as NotificationActionData
  } catch {
    return {}
  }
}

function toNotification(row: NotificationRow): unknown {
  const a = parseActionData(row)
  return {
    id: row.id,
    user_id: row.user_id,
    type: row.type as NotificationType,
    message: row.message,
    reference_type: row.reference_type ?? null,
    reference_id: row.reference_id ?? null,
    is_read: row.is_read ?? false,
    read_at: row.read_at ?? null,
    created_at: row.created_at ?? new Date().toISOString(),
    timestampStr: formatDistanceToNow(new Date(row.created_at ?? new Date().toISOString())) + ' ago',
    sender: {
      id: (row as unknown as { sender?: { id?: string } }).sender?.id || row.sender_id || a.sender_id || a.request_id || '',
      name: (row as unknown as { sender?: { full_name?: string } }).sender?.full_name || a.sender_name || a.receiver_name || 'System',
      avatar: (row as unknown as { sender?: { avatar_url?: string } }).sender?.avatar_url || a.sender_avatar || a.receiver_avatar || '',
      role: (row as unknown as { sender?: { primary_domain?: string } }).sender?.primary_domain || a.sender_role || a.sender_domain || 'Member',
      subscription_tier: (row as unknown as { sender?: { subscription_tier?: unknown } }).sender?.subscription_tier,
      is_admin: (row as unknown as { sender?: { is_admin?: unknown } }).sender?.is_admin,
    },
    title: a.project_title || a.workspace_name || a.opinion_title || (row.type === 'direct_message' ? 'Direct Message' : 'Notification'),
    content: a.direct_message || a.sender_message || a.comment_body || row.message,
    receiver_role: a.receiver_role,
    rejection_reason: a.rejection_reason || a.reason,
    doc_type: a.doc_type,
    workspace_name: a.workspace_name,
    workspace_id: a.workspace_id || (row.reference_type === 'workspace' ? row.reference_id : null),
    workspace_role: a.workspace_role,
    meta_count: a.meta_count,
    request_id: a.request_id || (row.reference_type === 'collaboration_requests' ? row.reference_id : null),
    comment_id: a.comment_id,
    handled: (row as unknown as Record<string, unknown>).handled,
    status: (row as unknown as Record<string, unknown>).status,
    action_data: a,
  }
}

// ── Constants (identical to Supabase version) ─────────────────────────────────
const MAX_SEEN_IDS    = 1_000
const POLL_INTERVAL_MS = 15_000 + Math.floor(Math.random() * 10_000)

// ── Hook ──────────────────────────────────────────────────────────────────────

interface UseNotificationSocketOptions {
  userId: string | null | undefined
  showToasts?: boolean
}

interface UseNotificationSocketReturn {
  isConnected: boolean
}

export function useNotificationSocket({
  userId,
  showToasts = true,
}: UseNotificationSocketOptions): UseNotificationSocketReturn {
  const router = useRouter()
  const { socket, isConnected: socketConnected } = useSocketContext()
  const { addNotification, markRead, setOpen } = useNotificationStore()

  const seenIdsRef      = useRef<Set<string>>(new Set())
  const hasHydratedRef  = useRef(false)
  const lastUserIdRef   = useRef<string | null | undefined>(null)
  const pollingRef      = useRef<ReturnType<typeof setInterval> | null>(null)

  // ── Toast factory (identical logic to Supabase version) ──────────────────────
  const showToast = useCallback(
    (row: NotificationRow) => {
      if (!showToasts) return
      const a = parseActionData(row)
      const { type, message } = row

      let displayMessage = message
      if (type === 'opinion_liked')    displayMessage = `${a.sender_name || 'Someone'} liked your opinion`
      if (type === 'project_liked')    displayMessage = `${a.sender_name || 'Someone'} liked your project`
      if (type === 'hiring_post_liked') displayMessage = `${a.sender_name || 'Someone'} liked your hiring post`
      if (type === 'opinion_commented') displayMessage = `${a.sender_name || 'Someone'} commented on your opinion`
      if (type === 'comment_replied')   displayMessage = `${a.sender_name || 'Someone'} replied to your comment`

      switch (type as NotificationType) {
        case 'collab_request':
          toast(displayMessage, {
            duration: 8000,
            description: a.project_title ? `Project: ${a.project_title}` : undefined,
            action: { label: 'View Request', onClick: () => setOpen(true) },
          })
          window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
          break
        case 'collab_accepted': {
          const accepterName = a.sender_name || 'Someone'
          toast.success(`🎉 ${accepterName} accepted your collaboration request!`, {
            duration: 10000,
            description: a.workspace_name ? `Workspace: ${a.workspace_name}` : undefined,
            action: a.workspace_id ? { label: 'Open Workspace', onClick: () => router.push(`/active-team/${a.workspace_id}`) } : undefined,
          })
          window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
          window.dispatchEvent(new CustomEvent('DEVOCEAN:notifications:refresh'))
          break
        }
        case 'collab_rejected': {
          const rReason = a.rejection_reason || a.reason
          const rejectorName = a.sender_name || 'Someone'
          const wsName = a.workspace_name ? ` for ${a.workspace_name}` : ''
          toast.error(`❌ ${rejectorName} declined your request${wsName}${rReason ? ` · "${rReason}"` : ''}`, {
            duration: 8000,
            description: rReason ? `Message: ${rReason}` : undefined,
          })
          window.dispatchEvent(new CustomEvent('DEVOCEAN:notifications:refresh'))
          break
        }
        case 'workspace_message':
        case 'team_message':
          toast(message, {
            duration: 6000,
            action: { label: 'View Thread', onClick: () => a.workspace_id ? router.push(`/active-team/${a.workspace_id}`) : setOpen(true) },
          })
          break
        case 'direct_message':
          toast(`📩 ${a.sender_name || 'Someone'} sent a message`, {
            duration: 8000,
            description: a.direct_message,
            action: { label: 'Reply', onClick: () => setOpen(true) },
          })
          break
        case 'new_follower': {
          const followerName = a.follower_name || a.sender_name || 'Someone'
          const followerUuid = a.follower_uuid || a.follower_id || a.sender_id
          toast.success(`👤 ${followerName} started following you!`, {
            duration: 6000,
            action: followerUuid ? { label: 'View Profile', onClick: () => router.push(`/profile/${followerUuid}`) } : undefined,
          })
          break
        }
        case 'workspace_reactivated':
          toast.success(`🚀 ${message}`, {
            duration: 8000,
            action: a.workspace_id || row.reference_id
              ? { label: a.button_text || 'See Workspace', onClick: () => router.push(`/active-team/${a.workspace_id || row.reference_id}`) }
              : undefined,
          })
          window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
          break
        default:
          toast(message, {
            duration: 5000,
            action: row.reference_id
              ? { label: 'View', onClick: () => window.dispatchEvent(new CustomEvent('DEVOCEAN:notification:click', { detail: toNotification(row) })) }
              : undefined,
          })
      }
    },
    [showToasts, setOpen, router],
  )

  // ── Polling fallback (identical to Supabase version) ─────────────────────────
  const pollNotifications = useCallback(async () => {
    if (!userId) return
    try {
      const res = await fetch('/api/notifications?limit=50&unread=true')
      if (!res.ok) return
      const data = await res.json() as { notifications?: NotificationRow[] }
      const fresh = data.notifications || []

      for (const n of fresh) {
        if (seenIdsRef.current.has(n.id)) continue
        if (seenIdsRef.current.size >= MAX_SEEN_IDS) {
          const arr = Array.from(seenIdsRef.current)
          arr.slice(0, MAX_SEEN_IDS / 2).forEach(id => seenIdsRef.current.delete(id))
        }
        seenIdsRef.current.add(n.id)
        addNotification(toNotification(n) as Parameters<typeof addNotification>[0])
      }
    } catch {
      // Silent — polling is best-effort
    }
  }, [userId, addNotification])

  // ── Socket event subscriptions ───────────────────────────────────────────────
  useEffect(() => {
    // Reset on user change
    if (userId !== lastUserIdRef.current) {
      hasHydratedRef.current = false
      seenIdsRef.current.clear()
      lastUserIdRef.current = userId
    }

    if (!userId || !socket) return

    // Seed seenIds once on mount (prevents ghost toasts for existing notifications)
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true
      fetch('/api/notifications?limit=50')
        .then(r => r.ok ? r.json() : null)
        .then((data: { notifications?: NotificationRow[] } | null) => {
          if (data?.notifications) {
            data.notifications.forEach((n: NotificationRow) => seenIdsRef.current.add(n.id))
          }
        })
        .catch(() => { /* silent */ })
    }

    // ── notification:new — fired by socket server when a new notification arrives ──
    const handleNewNotification = (row: NotificationRow) => {
      if (!row?.id) return
      if (seenIdsRef.current.has(row.id)) return

      if (seenIdsRef.current.size >= MAX_SEEN_IDS) {
        const arr = Array.from(seenIdsRef.current)
        arr.slice(0, MAX_SEEN_IDS / 2).forEach(id => seenIdsRef.current.delete(id))
      }

      seenIdsRef.current.add(row.id)
      addNotification(toNotification(row) as Parameters<typeof addNotification>[0])
      if (showToasts) showToast(row)
    }

    // ── notification:read_sync — keep read state in sync across tabs ─────────────
    const handleReadSync = (payload: { id: string; is_read: boolean }) => {
      if (payload?.is_read) markRead(payload.id)
    }

    socket.on('notification:new',      handleNewNotification)
    socket.on('notification:read_sync', handleReadSync)

    return () => {
      socket.off('notification:new',      handleNewNotification)
      socket.off('notification:read_sync', handleReadSync)
    }
  }, [userId, socket, addNotification, markRead, showToasts, showToast])

  // ── Polling fallback + window focus sync ─────────────────────────────────────
  useEffect(() => {
    if (!userId) return

    if (pollingRef.current) clearInterval(pollingRef.current)
    pollingRef.current = setInterval(pollNotifications, POLL_INTERVAL_MS)
    void pollNotifications()

    const handleFocus = () => { void pollNotifications() }
    window.addEventListener('focus', handleFocus)

    return () => {
      window.removeEventListener('focus', handleFocus)
      if (pollingRef.current) {
        clearInterval(pollingRef.current)
        pollingRef.current = null
      }
    }
  }, [userId, pollNotifications])

  return { isConnected: socketConnected }
}
