// ─── Offline Queue ────────────────────────────────────────────────────────────
// Messages sent while offline are persisted to localStorage and replayed
// automatically when the browser regains connectivity.
//
// Extracted from TeamChat.tsx for modularity and testability.

const OFFLINE_QUEUE_KEY = 'devocean:offline_msg_queue'

export type QueuedMessage = {
  payload: {
    id?: string
    workspace_id: string
    content: string
    link_url?: string
    link_type?: string
    message_type?: 'text' | 'link' | 'image' | 'file'
    attachment_url?: string
    attachment_name?: string
    attachment_mime_type?: string
    attachment_size?: number
    reply_to_id?: string
  }
  queuedAt: number
}

export function enqueueOfflineMessage(payload: QueuedMessage['payload']): void {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY)
    const queue: QueuedMessage[] = raw ? JSON.parse(raw) : []
    queue.push({ payload, queuedAt: Date.now() })
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue))
  } catch {
    // localStorage unavailable (SSR / private mode) — silently skip
  }
}

export async function flushOfflineQueue(
  sender: (payload: QueuedMessage['payload']) => Promise<any>
): Promise<void> {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY)
    if (!raw) return
    const queue: QueuedMessage[] = JSON.parse(raw)
    if (!queue.length) return
    localStorage.removeItem(OFFLINE_QUEUE_KEY)
    for (const item of queue) {
      // Discard messages older than 24 h to avoid ghost messages
      if (Date.now() - item.queuedAt < 86_400_000) {
        await sender(item.payload).catch(() => {})
      }
    }
  } catch {
    // Corrupt queue — clear it
    localStorage.removeItem(OFFLINE_QUEUE_KEY)
  }
}
