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
import { formatDistanceToNow } from 'date-fns'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@clerk/nextjs'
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
  is_event_reminder?: boolean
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
    timestampStr: formatDistanceToNow(new Date(row.created_at ?? new Date().toISOString())) + ' ago',

    sender: {
      id: (row as any).sender?.id || row.sender_id || a.sender_id || a.request_id || '',
      name: (row as any).sender?.full_name || a.sender_name || a.receiver_name || 'System',
      avatar: (row as any).sender?.avatar_url || a.sender_avatar || a.receiver_avatar || '',
      role: (row as any).sender?.primary_domain || a.sender_role || a.sender_domain || 'Member',
      subscription_tier: (row as any).sender?.subscription_tier,
      is_admin: (row as any).sender?.is_admin,
    },

    title: a.project_title || a.workspace_name || a.opinion_title || (row.type === 'direct_message' ? 'Direct Message' : 'Notification'),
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
    handled: (row as any).handled,
    status: (row as any).status,
    action_data: a,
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
// Polling interval — 15s base + random jitter (0-10s) to spread load
const POLL_INTERVAL_MS = 15_000 + Math.floor(Math.random() * 10_000)
// Max size of the seen-IDs set to prevent unbounded memory growth
const MAX_SEEN_IDS = 1_000

export function useNotifications({
  userId,
  showToasts = true,
}: UseNotificationsOptions): UseNotificationsReturn {
  const { getToken } = useAuth()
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
  // Hydration flag — ensures we only seed existing notification IDs once per mount
  const hasHydratedRef = useRef(false)
  // Track last used ID to detect user switches
  const lastUserIdRef = useRef<string | null | undefined>(null)

  const { addNotification, markRead, setOpen } = useNotificationStore()

  // ── Toast factory ────────────────────────────────────────────────────────────

  const showToast = useCallback(
    (row: NotificationRow) => {
      if (!showToasts) return
      const a = parseActionData(row)
      const { type, message } = row
      
      let displayMessage = message

      // Format based on type if message is missing or generic
      if (type === 'opinion_liked') {
        const sender = a.sender_name || 'Someone'
        displayMessage = `${sender} liked your opinion`
      } else if (type === 'project_liked') {
        const sender = a.sender_name || 'Someone'
        displayMessage = `${sender} liked your project`
      } else if (type === 'hiring_post_liked') {
        const sender = a.sender_name || 'Someone'
        displayMessage = `${sender} liked your hiring post`
      } else if (type === 'opinion_commented') {
        const sender = a.sender_name || 'Someone'
        displayMessage = `${sender} commented on your opinion`
      } else if (type === 'comment_replied') {
        const sender = a.sender_name || 'Someone'
        displayMessage = `${sender} replied to your comment`
      }

      if (type === 'event_reminder' || a.is_event_reminder) {
        toast.error('THE EVENT WILL START IN 1 HOUR', {
          description: message,
          duration: 10000,
          action: a.workspace_id
            ? {
                label: 'Open Team',
                onClick: () => router.push(`/active-team/${a.workspace_id}`),
              }
            : { label: 'View', onClick: () => setOpen(true) },
        })
        return
      }

      switch (type as NotificationType) {
        case 'collab_request':
          toast(displayMessage, {
            duration: 8000,
            description: a.project_title ? `Project: ${a.project_title}` : undefined,
            action: { label: 'View Request', onClick: () => setOpen(true) },
          })
          window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
          break

        case 'collab_accepted':
          {
            const accepterName = a.sender_name || 'Someone'
            toast.success(`🎉 ${accepterName} accepted your collaboration request!`, {
              duration: 10000,
              description: a.workspace_name ? `Workspace: ${a.workspace_name}` : undefined,
              action: a.workspace_id
                ? {
                  label: 'Open Workspace',
                  onClick: () => router.push(`/active-team/${a.workspace_id}`),
                }
                : undefined,
            })
            window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
            // Re-fetch notifications so the panel shows the enriched version with JOIN data
            window.dispatchEvent(new CustomEvent('DEVOCEAN:notifications:refresh'))
          }
          break

        case 'collab_rejected':
          {
            const rReason = a.rejection_reason || a.reason
            const rejectorName = a.sender_name || 'Someone'
            const wsName = a.workspace_name ? ` for ${a.workspace_name}` : ''
            toast.error(
              `❌ ${rejectorName} declined your request${wsName}${rReason ? ` · "${rReason}"` : ''}`,
              { duration: 8000, description: rReason ? `Message: ${rReason}` : undefined },
            )
            // Re-fetch so panel has enriched data from DB with JOIN
            window.dispatchEvent(new CustomEvent('DEVOCEAN:notifications:refresh'))
          }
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

        case 'new_follower': {
          const followerName = a.follower_name || a.sender_name || 'Someone'
          const followerUuid = a.follower_uuid || a.follower_id || a.sender_id
          toast.success(`👤 ${followerName} started following you!`, {
            duration: 6000,
            action: followerUuid
              ? {
                label: 'View Profile',
                onClick: () => router.push(`/profile/${followerUuid}`),
              }
              : undefined,
          })
          break
        }

        case 'workspace_reactivated':
          toast.success(`🚀 ${message}`, {
            duration: 8000,
            action: a.workspace_id || row.reference_id
              ? {
                  label: a.button_text || 'See Workspace',
                  onClick: () => router.push(`/active-team/${a.workspace_id || row.reference_id}`),
                }
              : undefined,
          })
          window.dispatchEvent(new CustomEvent('DEVOCEAN:workspace:refresh'))
          break

        default:
          toast(message, {
            duration: 5000,
            action: row.reference_id
              ? {
                label: 'View',
                onClick: () =>
                  window.dispatchEvent(
                    new CustomEvent('DEVOCEAN:notification:click', {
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
      // Only fetch recent unread notifications for polling.
      // We NEVER show toasts in the polling path — toasts are ONLY for
      // real-time INSERT events. Polling is purely a sync/catch-up mechanism.
      // This prevents "ghost toasts" for old notifications when the store is cleared.
      const res = await fetch('/api/notifications?limit=50&unread=true')
      if (!res.ok) return
      const data = await res.json()
      const fresh: any[] = data.notifications || []

      for (const n of fresh) {
        if (seenIdsRef.current.has(n.id)) continue

        // Trim seen-IDs set if it grows too large (prevents memory leak)
        if (seenIdsRef.current.size >= MAX_SEEN_IDS) {
          const arr = Array.from(seenIdsRef.current)
          // Remove the oldest half
          arr.slice(0, MAX_SEEN_IDS / 2).forEach(id => seenIdsRef.current.delete(id))
        }

        seenIdsRef.current.add(n.id)
        const mapped = toNotification(n as NotificationRow)
        addNotification(mapped)
        // ⚠️ NO toast here — toasts are only for realtime INSERTs below
      }
    } catch {
      // Silently ignore — polling is best-effort
    }
  }, [userId, addNotification])

  // ── Channel lifecycle ─────────────────────────────────────────────────────────
  // This is the core fix: we use a recursive function that ALWAYS tears down
  // the old channel and creates a brand-new one on retry, rather than calling
  // .subscribe() on a dead channel.

  useEffect(() => {
    // Reset state if user changes to prevent cross-account ghost notifications
    if (userId !== lastUserIdRef.current) {
      hasHydratedRef.current = false
      seenIdsRef.current.clear()
      lastUserIdRef.current = userId
    }

    if (!userId) return

    const supabase = createClient()
    isTornDownRef.current = false
    retryCountRef.current = 0

    const setupAuthAndSubscribe = async () => {
      let token: string | null = null
      try {
        token = await getToken({ template: 'supabase' })
      } catch (e) {
        console.error('[DEVOCEAN] Clerk JWT Template "supabase" is missing for Notifications.')
      }

      if (token) {
        await supabase.auth.setSession({
          access_token: token,
          refresh_token: '', 
        })
      }
      createAndSubscribe()
    }

    // ── Pre-seed seenIds ─────────────────────────────────────────────────────
    const seedSeenIds = async () => {
      try {
        const res = await fetch('/api/notifications?limit=50')
        if (res.ok) {
          const data = await res.json()
          const notifications = data.notifications || []
          notifications.forEach((n: any) => seenIdsRef.current.add(n.id))
          console.log('[useNotifications] Seeded seenIds with', seenIdsRef.current.size, 'existing notifications')
        }
      } catch (err) {
        console.error('[useNotifications] Failed to seed seenIds:', err)
      } finally {
        hasHydratedRef.current = true
      }
    }

    if (!hasHydratedRef.current) {
      seedSeenIds()
    }

    // 2. Also pre-seed from memory for instant protection
    const currentNotifs = useNotificationStore.getState().notifications
    currentNotifs.forEach((n: any) => seenIdsRef.current.add(n.id))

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

    setupAuthAndSubscribe()

    // Start polling fallback — always runs as a backstop
    if (pollingRef.current) clearInterval(pollingRef.current)
    pollingRef.current = setInterval(pollNotifications, POLL_INTERVAL_MS)

    // Immediate poll on mount
    void pollNotifications()

    // Poll on window focus — instant catch-up when user switches back to tab
    const handleFocus = () => { void pollNotifications() }
    window.addEventListener('focus', handleFocus)

    return () => {
      isTornDownRef.current = true
      clearTimers()
      removeCurrentChannel()
      window.removeEventListener('focus', handleFocus)
      if (pollingRef.current) {
        clearInterval(pollingRef.current)
        pollingRef.current = null
      }
    }
  }, [userId, showToasts, addNotification, markRead, showToast, pollNotifications])

  return { isConnected }
}

