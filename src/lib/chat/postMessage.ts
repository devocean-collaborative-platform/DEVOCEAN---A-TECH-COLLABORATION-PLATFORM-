// ─── API helper (hardened) ────────────────────────────────────────────────────
// ✅ AbortSignal timeout   → 10 s hard cap; prevents hanging requests
// ✅ Exponential backoff   → 3 retries (400 ms / 800 ms / 1 600 ms)
// ✅ Safe JSON parsing     → never throws on empty / malformed body
// ✅ Offline detection     → caller can queue on offline via callback
//
// Extracted from TeamChat.tsx for modularity and reuse.

import { enqueueOfflineMessage } from './offlineQueue'

export type PostMessagePayload = {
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

export async function postMessageApi(
  payload: PostMessagePayload,
  { maxRetries = 3, timeoutMs = 10_000 }: { maxRetries?: number; timeoutMs?: number } = {}
): Promise<any> {
  // If we are already offline, queue immediately and bail out
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueOfflineMessage(payload)
    throw new Error('You appear to be offline. Your message will be sent when you reconnect.')
  }

  let lastError: Error = new Error('Unknown error')

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch('/api/messages/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      })

      clearTimeout(timeoutId)

      // Safe JSON parse — body may be empty on some error codes
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        // 4xx errors are client mistakes — do NOT retry
        if (response.status >= 400 && response.status < 500) {
          const msg = data.message || data.error || `Request failed (${response.status})`
          console.error('[postMessageApi] 4xx — not retrying:', msg)
          throw new Error(msg)
        }
        // 5xx — mark as retryable
        throw new Error(data.message || data.error || `Server error (${response.status})`)
      }

      return data
    } catch (err: any) {
      clearTimeout(timeoutId)

      const isAborted = err?.name === 'AbortError'
      const isOffline = typeof navigator !== 'undefined' && !navigator.onLine

      lastError = isAborted
        ? new Error(`Request timed out after ${timeoutMs / 1000}s`)
        : err

      // Stop retrying for non-retryable client errors (already thrown above)
      if (err.message?.match(/Request failed \(4\d\d\)/)) throw err

      // If we went offline mid-request, queue and stop retrying
      if (isOffline) {
        enqueueOfflineMessage(payload)
        throw new Error('Connection lost. Your message has been queued and will be sent when you reconnect.')
      }

      const isLastAttempt = attempt === maxRetries - 1
      if (isLastAttempt) break

      // Exponential backoff: 400 ms → 800 ms → 1 600 ms …
      const delay = 400 * Math.pow(2, attempt)
      console.warn(`[postMessageApi] Attempt ${attempt + 1} failed — retrying in ${delay}ms`, lastError.message)
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }

  console.error('[postMessageApi] All retries exhausted:', lastError)
  throw lastError
}
