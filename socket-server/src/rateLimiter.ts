// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/rateLimiter.ts
//
// Per-connection in-memory rate limiter for Socket.IO events.
//
// Design:
// - Uses a sliding window counter keyed by socket ID.
// - Each socket gets its own counter, reset after `windowMs`.
// - When a socket exceeds `max` events in the window, the event is
//   dropped and the socket receives a RATE_LIMITED error event.
// - Counter entries are automatically cleaned up on socket disconnect.
// ─────────────────────────────────────────────────────────────────────────────

import type { Socket } from 'socket.io'
import { config } from './config'
import { logger } from './logger'

interface RateLimitEntry {
  count: number
  resetAt: number
  timerId: ReturnType<typeof setTimeout>
}

// Global map — survives across multiple rate-limit checks for the same socket
const counters = new Map<string, RateLimitEntry>()

/**
 * Returns true if the socket is within rate limit bounds, false if exceeded.
 * Call this at the top of every sensitive event handler.
 */
export function isAllowed(socket: Socket): boolean {
  const now = Date.now()
  const existing = counters.get(socket.id)

  if (!existing || now >= existing.resetAt) {
    // New window — reset counter
    if (existing) clearTimeout(existing.timerId)

    const timerId = setTimeout(() => {
      counters.delete(socket.id)
    }, config.rateLimit.windowMs)

    // Allow timer to be GC'd if process exits
    if (timerId.unref) timerId.unref()

    counters.set(socket.id, {
      count: 1,
      resetAt: now + config.rateLimit.windowMs,
      timerId,
    })
    return true
  }

  existing.count += 1

  if (existing.count > config.rateLimit.max) {
    logger.warn('[RateLimit] Socket exceeded event limit', {
      socketId: socket.id,
      userId: socket.data.userId,
      count: existing.count,
      max: config.rateLimit.max,
    })
    socket.emit('error', { code: 'RATE_LIMITED', message: 'Too many events. Slow down.' })
    return false
  }

  return true
}

/**
 * Clean up counter state when a socket disconnects.
 * Call this in the 'disconnect' handler.
 */
export function clearRateLimit(socketId: string): void {
  const existing = counters.get(socketId)
  if (existing) {
    clearTimeout(existing.timerId)
    counters.delete(socketId)
  }
}
