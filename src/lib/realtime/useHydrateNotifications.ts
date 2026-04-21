'use client'

// ─────────────────────────────────────────────────────────────────────────────
// useHydrateNotifications.ts
//
// Fetches the initial notification list from /api/notifications and
// seeds the Zustand notification store. Also resolves + returns the
// Supabase user UUID so the realtime hook can subscribe.
//
// IMPORTANT: Uses a retry loop so a slow API response doesn't leave the
// realtime subscription permanently unsubscribed.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from 'react'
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
    sender: {
      id:     n.sender?.id     || n.sender_id || actionData.sender_id || actionData.requester_id || '',
      name:   n.sender?.full_name || actionData.sender_name   || actionData.receiver_name || 'System',
      avatar: n.sender?.avatar_url || actionData.sender_avatar || actionData.receiver_avatar || '',
      role:   n.sender?.primary_domain || actionData.sender_role   || actionData.sender_domain || 'Member',
    },
    // For collab_request: title = project name / workspace name
    title:           actionData.project_title   || actionData.workspace_name  || actionData.opinion_title || (n.type === 'direct_message' ? 'Direct Message' : 'Unknown'),
    content:         actionData.direct_message  || actionData.sender_message  || actionData.comment_body    || n.message,
    receiver_role:   actionData.receiver_role,
    rejection_reason: actionData.rejection_reason || actionData.reason,
    doc_type:        actionData.doc_type,
    workspace_name:  actionData.workspace_name,
    workspace_id:    actionData.workspace_id    || (n.reference_type === 'workspace' ? n.reference_id : null),
    workspace_role:  actionData.workspace_role,
    meta_count:      actionData.meta_count,
    // For collab_request: request_id should be the collaboration request id
    request_id:      actionData.request_id      || (n.reference_type === 'collaboration_requests' ? n.reference_id : null),
    comment_id:      actionData.comment_id,
    reference_id:    n.reference_id,
    reference_type:  n.reference_type,
  }
}

export function useHydrateNotifications(clerkUserId: string | null | undefined): string | null {
  const { setNotifications } = useNotificationStore()
  const [supabaseId, setSupabaseId] = useState<string | null>(null)
  const hasFetched = useRef(false)
  const lastClerkId = useRef<string | null>(null)
  const retryCount = useRef(0)

  useEffect(() => {
    // Reset when user changes
    if (!clerkUserId) {
      hasFetched.current = false
      retryCount.current = 0
      setSupabaseId(null)
      lastClerkId.current = null
      return
    }

    // Reset if switching users directly
    if (clerkUserId !== lastClerkId.current) {
      hasFetched.current = false
      retryCount.current = 0
      lastClerkId.current = clerkUserId
      setSupabaseId(null) // reset so realtime hook drops old subscription
    }

    // Already hydrated for this session — don't re-fetch
    if (hasFetched.current) return
    hasFetched.current = true

    async function fetchNotifications() {
      try {
        const res = await fetch('/api/notifications?limit=50')
        if (!res.ok) {
          console.warn('[useHydrateNotifications] fetch failed:', res.status)
          // retry up to 3 times with increasing backoff
          if (retryCount.current < 3) {
            retryCount.current++
            setTimeout(fetchNotifications, 3000 * retryCount.current)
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
      } catch (err) {
        console.error('[useHydrateNotifications] unexpected error:', err)
        // retry after 5s on unexpected error
        if (retryCount.current < 3) {
          retryCount.current++
          setTimeout(fetchNotifications, 5000)
        }
      }
    }

    fetchNotifications()
  }, [clerkUserId, setNotifications])

  return supabaseId
}
