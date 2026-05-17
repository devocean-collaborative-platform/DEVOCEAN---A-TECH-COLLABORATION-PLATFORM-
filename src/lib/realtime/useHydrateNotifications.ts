'use client'

// ─────────────────────────────────────────────────────────────────────────────
// useHydrateNotifications.ts (v4 — hardened + auto-refresh)
//
// Fetches the initial notification list from /api/notifications and
// seeds the Zustand notification store. Also resolves + returns the
// Supabase user UUID so the realtime hook can subscribe.
//
// Key fixes vs v3:
// - Listens to 'DEVOCEAN:notifications:refresh' custom event to re-fetch
//   when realtime notifications arrive (ensures panel is always in sync).
// - hasFetched is only set to true AFTER a successful fetch (not before)
//   so transient errors can self-heal on next render cycle.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState, useCallback } from 'react'
import { useNotificationStore } from '@/store/useNotificationStore'

// Shared mapping function — same logic used in useNotifications.ts
function mapNotificationRow(n: any) {
  let actionData: any = {}
  try {
    if (n.action_data) {
      actionData = typeof n.action_data === 'string'
        ? JSON.parse(n.action_data)
        : n.action_data
    }
  } catch {}

  return {
    id: n.id,
    type: n.type,
    is_read: n.is_read,
    created_at: n.created_at,
    timestampStr: new Date(n.created_at).toLocaleDateString(),
    message: n.message,
    reference_id: n.reference_id,
    reference_type: n.reference_type,
    sender: {
      id:     n.sender?.id     || n.sender_id || actionData.sender_id || actionData.requester_id || '',
      name:   n.sender?.full_name || actionData.sender_name   || actionData.receiver_name || 'System',
      avatar: n.sender?.avatar_url || actionData.sender_avatar || actionData.receiver_avatar || '',
      role:   n.sender?.primary_domain || actionData.sender_role   || actionData.sender_domain || 'Member',
      subscription_tier: n.sender?.subscription_tier,
      is_admin: n.sender?.is_admin,
    },
    title:           actionData.project_title   || actionData.workspace_name  || actionData.opinion_title || (n.type === 'direct_message' ? 'Direct Message' : 'Notification'),
    content:         actionData.direct_message  || actionData.sender_message  || actionData.comment_body    || n.message,
    receiver_role:   actionData.receiver_role,
    rejection_reason: actionData.rejection_reason || actionData.reason,
    doc_type:        actionData.doc_type,
    workspace_name:  actionData.workspace_name,
    workspace_id:    actionData.workspace_id    || (n.reference_type === 'workspace' ? n.reference_id : null),
    workspace_role:  actionData.workspace_role,
    meta_count:      actionData.meta_count,
    request_id:      actionData.request_id      || (n.reference_type === 'collaboration_requests' ? n.reference_id : null),
    reclaim_id:      actionData.reclaim_id      || (n.reference_type === 'ownership_reclaim_requests' ? n.reference_id : null),
    comment_id:      actionData.comment_id,
    handled:         n.handled,
    status:          n.status,
    // Pass the full action_data so type-specific renderers (e.g. new_follower) can access
    // follower_name, follower_avatar, follower_uuid etc. directly
    action_data:     actionData,
  }
}

export function useHydrateNotifications(clerkUserId: string | null | undefined): string | null {
  const { setNotifications } = useNotificationStore()
  const [supabaseId, setSupabaseId] = useState<string | null>(null)
  const hasFetched = useRef(false)
  const lastClerkId = useRef<string | null>(null)
  const retryCount = useRef(0)

  const fetchNotifications = useCallback(async (force = false) => {
    // Allow forced re-fetch (e.g. after realtime event) even if already hydrated
    if (!force && hasFetched.current) return
    try {
      const res = await fetch('/api/notifications?limit=50', {
        cache: 'no-store',
      })

      if (!res.ok) {
        console.warn('[useHydrateNotifications] fetch failed:', res.status)
        if (retryCount.current < 3) {
          retryCount.current++
          setTimeout(() => fetchNotifications(force), 3000 * retryCount.current)
        }
        return
      }

      const data = await res.json()

      if (data.userId) {
        setSupabaseId(data.userId)
      }

      const mapped = (data.notifications || []).map(mapNotificationRow)
      setNotifications(mapped as any)
      retryCount.current = 0
      hasFetched.current = true
    } catch (err) {
      console.error('[useHydrateNotifications] unexpected error:', err)
      if (retryCount.current < 3) {
        retryCount.current++
        setTimeout(() => fetchNotifications(force), 5000)
      }
    }
  }, [setNotifications])

  useEffect(() => {
    if (!clerkUserId) {
      hasFetched.current = false
      retryCount.current = 0
      setSupabaseId(null)
      lastClerkId.current = null
      return
    }

    if (clerkUserId !== lastClerkId.current) {
      hasFetched.current = false
      retryCount.current = 0
      lastClerkId.current = clerkUserId
      setSupabaseId(null)
    }

    // Initial fetch
    fetchNotifications()

    // Listen for forced refresh events triggered by realtime INSERT handler
    // This ensures the panel re-fetches with the joined sender data after
    // a new notification arrives via websocket (which lacks JOIN data)
    const handleRefresh = () => fetchNotifications(true)
    window.addEventListener('DEVOCEAN:notifications:refresh', handleRefresh)
    return () => window.removeEventListener('DEVOCEAN:notifications:refresh', handleRefresh)
  }, [clerkUserId, fetchNotifications])

  return supabaseId
}

