'use client'

// ─────────────────────────────────────────────────────────────────────────────
// lib/realtime/useNotifications.ts  (v5 — hardened channel lifecycle)
//
// Subscribes to the `notifications` table for the current Supabase user.
//
// Channel:  notifications:{userId}
// Filter:   user_id=eq.{userId}
// Events:   INSERT (new notification), UPDATE (read-state sync from other tabs)
//
// Key fixes vs v4:
// - Broken retry logic removed: on CHANNEL_ERROR we now REMOVE the broken
//   channel and create a FRESH one rather than re-calling subscribe() on a
//   dead channel (which never recovers).
// - Retry count is scoped to the current userId effect invocation only.
// - TIMED_OUT now also triggers a full channel recreate, not re-subscribe.
// - A 5-second timeout guard is added — if Supabase hasn't confirmed
//   SUBSCRIBED within 5s we start the retry cycle proactively.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useNotificationStore } from '@/store/useNotificationStore'
import type { NotificationType } from '@/types/notification.types'

// ─── DB Row type ─────────────────────────────────────────────────────────────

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
  action_data?: Record<string, any> | null
}

// ─── action_data shape stored in notification rows ───────────────────────────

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
}

// ─── Parse action_data safely ─────────────────────────────────────────────────

function parseActionData(row: NotificationRow): NotificationActionData {
  if (!row.action_data) return {}
  try {
    if (typeof row.action_data === 'string') return JSON.parse(row.action_data)
    return row.action_data as NotificationActionData
  } catch {
    return {}
  }
}

// ─── Map DB row → enriched domain notification ────────────────────────────────

function toNotification(row: NotificationRow): any {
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

    // ── UI-enriched fields ───────────────────────────────────────────────────
    timestampStr: new Date(row.created_at ?? new Date().toISOString()).toLocaleDateString(),

    sender: {
      id: (row as any).sender?.id || row.sender_id || a.sender_id || a.request_id || '',
      name: (row as any).sender?.full_name || a.sender_name || a.receiver_name || 'System',
      avatar: (row as any).sender?.avatar_url || a.sender_avatar || a.receiver_avatar || '',
      role: (row as any).sender?.primary_domain || a.sender_role || a.sender_domain || 'Member',
    },

    title: a.project_title || a.workspace_name || a.opinion_title || (row.type === 'direct_message' ? 'Direct Message' : 'Unknown'),
    content: a.direct_message || a.sender_message || a.comment_body || row.message,

    receiver_role: a.receiver_role,
    rejection_reason: a.rejection_reason || a.reason,
    doc_type: a.doc_type,
    workspace_name: a.workspace_name,

    workspace_id:
      a.workspace_id ||
      (row.reference_type === 'workspace' ? row.reference_id : null),

    workspace_role: a.workspace_role,
    meta_count: a.meta_count,

    request_id:
      a.request_id ||
      (row.reference_type === 'collaboration_requests' ? row.reference_id : null),

    comment_id: a.comment_id,
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

interface UseNotificationsOptions {
  /** Supabase user UUID (not Clerk ID). Pass null/undefined to skip. */
  userId: string | null | undefined
  /** Show Sonner toasts on new notifications. Default: true */
  showToasts?: boolean
}

interface UseNotificationsReturn {
  isConnected: boolean
}

const MAX_RETRIES = 4
const BASE_RETRY_DELAY_MS = 2000
// If Supabase hasn't confirmed SUBSCRIBED within this time, start retry cycle
const SUBSCRIBE_TIMEOUT_MS = 8000

export function useNotifications({
  userId,
  showToasts = true,
}: UseNotificationsOptions): UseNotificationsReturn {
  const router = useRouter()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const subscribeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryCountRef = useRef(0)
  // Track IDs we've already shown toasts for (shared between realtime + polling)
  const seenIdsRef = useRef<Set<string>>(new Set())
  // Abort flag — set to true when the effect is tearing down
  const isTornDownRef = useRef(false)

  const { addNotification, markRead, setOpen } = useNotificationStore()

  // ── Toast factory ────────────────────────────────────────────────────────────

  const showToast = useCallback(
    (row: NotificationRow) => {
      if (!showToasts) return
      const a = parseActionData(row)
      const { type, message } = row

      switch (type as NotificationType) {
        case 'collab_request':
          toast(message, {
            duration: 8000,
            description: a.project_title ? `Project: ${a.project_title}` : undefined,
            action: { label: 'View Request', onClick: () => setOpen(true) },
          })
          window.dispatchEvent(new CustomEvent('nebula:workspace:refresh'))
          break

        case 'collab_accepted':
          toast.success(`🎉 ${message}`, {
            duration: 10000,
            action: a.workspace_id
              ? {
                label: 'Open Workspace',
                onClick: () => router.push(`/active-team/${a.workspace_id}`),
              }
              : undefined,
          })
          window.dispatchEvent(new CustomEvent('nebula:workspace:refresh'))
          break

        case 'collab_rejected':
          toast.error(
            a.reason
              ? `❌ ${message} · ${a.reason}`
              : `❌ ${message}`,
            { duration: 6000 },
          )
          break

        case 'workspace_message':
        case 'team_message':
          toast(message, {
            duration: 6000,
            action: {
              label: 'View Thread',
              onClick: () =>
                a.workspace_id
                  ? router.push(`/active-team/${a.workspace_id}`)
                  : setOpen(true),
            },
          })
          break

        case 'direct_message':
          toast(`📩 ${a.sender_name || 'Someone'} sent a message`, {
            duration: 8000,
            description: a.direct_message,
            action: { label: 'Reply', onClick: () => setOpen(true) },
          })
          break

        default:
          toast(message, {
            duration: 5000,
            action: row.reference_id
              ? {
                label: 'View',
                onClick: () =>
                  window.dispatchEvent(
                    new CustomEvent('nebula:notification:click', {
                      detail: toNotification(row),
                    }),
                  ),
              }
              : undefined,
          })
      }
    },
    [showToasts, setOpen, router],
  )

  // ── Polling fallback ──────────────────────────────────────────────────────────

  const pollNotifications = useCallback(async () => {
    if (!userId) return
    try {
      const res = await fetch('/api/notifications?limit=50')
      if (!res.ok) return
      const data = await res.json()
      const fresh: any[] = data.notifications || []

      for (const n of fresh) {
        if (!seenIdsRef.current.has(n.id)) {
          seenIdsRef.current.add(n.id)
          const mapped = toNotification(n as NotificationRow)
          addNotification(mapped)

          if (!n.is_read && showToasts) {
            showToast(n as NotificationRow)
          }
        }
      }
    } catch {
      // Silently ignore — polling is best-effort
    }
  }, [userId, addNotification, showToasts, showToast])

  // ── Channel lifecycle ─────────────────────────────────────────────────────────
  // This is the core fix: we use a recursive function that ALWAYS tears down
  // the old channel and creates a brand-new one on retry, rather than calling
  // .subscribe() on a dead channel.

  useEffect(() => {
    if (!userId) return

    const supabase = createClient()
    isTornDownRef.current = false
    retryCountRef.current = 0

    // Seed seenIds so we don't re-toast already-loaded notifications
    const currentNotifs = useNotificationStore.getState().notifications
    seenIdsRef.current = new Set((currentNotifs || []).map((n: any) => n.id))

    function clearTimers() {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current)
        retryTimeoutRef.current = null
      }
      if (subscribeTimeoutRef.current) {
        clearTimeout(subscribeTimeoutRef.current)
        subscribeTimeoutRef.current = null
      }
    }

    function removeCurrentChannel() {
      if (channelRef.current) {
        // Fire-and-forget — we don't await this
        void supabase.removeChannel(channelRef.current)
        channelRef.current = null
      }
      setIsConnected(false)
    }

    // Creates a fresh channel and subscribes. On failure, retries with
    // exponential backoff by calling itself recursively (after teardown).
    function createAndSubscribe() {
      if (isTornDownRef.current) return

      removeCurrentChannel()
      clearTimers()

      const channelName = `notifications:${userId}`

      const channel = supabase
        .channel(channelName)

        .on<NotificationRow>(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const notification = toNotification(payload.new)
            if (seenIdsRef.current.has(payload.new.id)) return
            seenIdsRef.current.add(payload.new.id)
            addNotification(notification)
            if (showToasts) showToast(payload.new)
          },
        )

        .on<NotificationRow>(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            if (payload.new.is_read) markRead(payload.new.id)
          },
        )

        .subscribe((status, err) => {
          if (isTornDownRef.current) return

          if (status === 'SUBSCRIBED') {
            // Successfully connected — clear any pending retry timer
            clearTimers()
            retryCountRef.current = 0
            setIsConnected(true)
            return
          }

          setIsConnected(false)

          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            if (status === 'CHANNEL_ERROR') {
              // Only log as error on first failure to avoid console spam
              if (retryCountRef.current === 0) {
                console.warn(
                  `[useNotifications] Channel error for user ${userId}. ` +
                  `Cause: ${err ?? 'RLS policy or publication missing on notifications table. ' +
                  'Run NOTIFICATIONS_REALTIME_DEFINITIVE_FIX.sql in Supabase SQL Editor.'}`
                )
              }
            }

            if (retryCountRef.current < MAX_RETRIES) {
              const delay = BASE_RETRY_DELAY_MS * Math.pow(2, retryCountRef.current)
              retryCountRef.current++
              console.warn(
                `[useNotifications] Reconnect attempt ${retryCountRef.current}/${MAX_RETRIES} in ${delay}ms...`
              )
              retryTimeoutRef.current = setTimeout(createAndSubscribe, delay)
            } else {
              console.warn(
                '[useNotifications] Max reconnect attempts reached.' +
                ' Falling back to polling-only mode. Realtime disabled for this session.'
              )
            }
          }
        })

      channelRef.current = channel

      // Safety timeout: if Supabase hasn't responded with SUBSCRIBED within
      // SUBSCRIBE_TIMEOUT_MS, trigger the retry cycle proactively.
      subscribeTimeoutRef.current = setTimeout(() => {
        if (!isTornDownRef.current && !channel) return
        // Only trigger if we haven't connected yet
        const state = (channel as any)?._state
        if (state !== 'joined' && retryCountRef.current < MAX_RETRIES) {
          console.warn(`[useNotifications] Subscribe timeout for user ${userId}. Retrying...`)
          // createAndSubscribe will clear this timer and start fresh
          createAndSubscribe()
        }
      }, SUBSCRIBE_TIMEOUT_MS)
    }

    createAndSubscribe()

    // Start polling fallback (15s interval) — always runs as a backstop
    if (pollingRef.current) clearInterval(pollingRef.current)
    pollingRef.current = setInterval(pollNotifications, 15000)

    // Immediate poll on mount
    void pollNotifications()

    return () => {
      isTornDownRef.current = true
      clearTimers()
      removeCurrentChannel()
      if (pollingRef.current) {
        clearInterval(pollingRef.current)
        pollingRef.current = null
      }
    }
  }, [userId, showToasts, addNotification, markRead, showToast, pollNotifications])

  return { isConnected }
}
