// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/presence.ts
//
// In-memory presence tracking backed by Redis for cross-worker sync.
//
// Design:
// - Each socket join/leave is tracked in a Redis HSET keyed by workspaceId.
// - HSET value: serialised PresenceEntry (userId, connectedAt, socketId).
// - Presence state is broadcast to workspace room on every change.
// - Stale entries (from crashed workers) are cleared via TTL + heartbeat.
//
// Security:
// - Only the userId from the verified JWT (socket.data.userId) is stored.
// - Clients cannot inject arbitrary user IDs into presence state.
// ─────────────────────────────────────────────────────────────────────────────

import type { Redis } from 'ioredis'
import type { Server } from 'socket.io'
import { logger } from './logger'

const PRESENCE_TTL_SECONDS = 90        // Expire stale entries after 90s
const HEARTBEAT_INTERVAL_MS = 30_000   // Refresh TTL every 30s

export interface PresenceEntry {
  userId: string
  socketId: string
  connectedAt: string
  workspaceId: string
}

/**
 * Marks a user as online in a workspace.
 * Stores their presence in Redis and broadcasts the updated online list.
 */
export async function userJoinedWorkspace(
  redis: Redis,
  io: Server,
  workspaceId: string,
  userId: string,
  socketId: string,
): Promise<void> {
  try {
    const key = presenceKey(workspaceId)
    const entry: PresenceEntry = {
      userId,
      socketId,
      workspaceId,
      connectedAt: new Date().toISOString(),
    }
    // The hash field is the socket ID, not user ID. A user may have multiple
    // tabs/devices; each session must remain present until that exact socket
    // disconnects.
    await redis.hset(key, socketId, JSON.stringify(entry))
    await redis.expire(key, PRESENCE_TTL_SECONDS)

    const onlineUsers = await getOnlineUsers(redis, workspaceId)
    io.to(workspaceRoomId(workspaceId)).emit('workspace:presence', { onlineUsers })

    logger.debug('[Presence] User joined workspace', { userId, workspaceId })
  } catch (err) {
    logger.error('[Presence] Failed to track join', {
      userId,
      workspaceId,
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

/**
 * Marks a user as offline from a workspace.
 * Removes their presence from Redis and broadcasts the updated online list.
 */
export async function userLeftWorkspace(
  redis: Redis,
  io: Server,
  workspaceId: string,
  socketId: string,
): Promise<void> {
  try {
    const key = presenceKey(workspaceId)
    await redis.hdel(key, socketId)

    const onlineUsers = await getOnlineUsers(redis, workspaceId)
    io.to(workspaceRoomId(workspaceId)).emit('workspace:presence', { onlineUsers })

    logger.debug('[Presence] Socket left workspace', { socketId, workspaceId })
  } catch (err) {
    logger.error('[Presence] Failed to track leave', {
      socketId,
      workspaceId,
      error: err instanceof Error ? err.message : String(err),
    })
  }
}

/**
 * Refreshes the TTL for a user's presence entry (heartbeat).
 * Prevents stale entries from lingering after a graceful disconnect
 * that skips the cleanup path.
 */
export async function refreshPresence(
  redis: Redis,
  workspaceId: string,
  socketId: string,
): Promise<void> {
  try {
    const key = presenceKey(workspaceId)
    const raw = await redis.hget(key, socketId)
    if (!raw) return // User already removed

    const entry: PresenceEntry = JSON.parse(raw)
    if (entry.socketId !== socketId) return // Different socket owns this presence now

    await redis.expire(key, PRESENCE_TTL_SECONDS)
  } catch {
    // Silent — heartbeat failure is non-critical
  }
}

/**
 * Returns the list of online userIds for a given workspace.
 */
export async function getOnlineUsers(
  redis: Redis,
  workspaceId: string,
): Promise<string[]> {
  try {
    const raw = await redis.hvals(presenceKey(workspaceId))
    return [...new Set(raw
      .map((v) => {
        try {
          return (JSON.parse(v) as PresenceEntry).userId
        } catch {
          return null
        }
      })
      .filter((id): id is string => id !== null))]
  } catch {
    return []
  }
}

/**
 * Sets up a heartbeat interval that keeps the user's presence entry alive.
 * Returns a cleanup function to call on disconnect.
 */
export function startPresenceHeartbeat(
  redis: Redis,
  workspaceId: string,
  socketId: string,
): () => void {
  const timerId = setInterval(() => {
    void refreshPresence(redis, workspaceId, socketId)
  }, HEARTBEAT_INTERVAL_MS)

  if (timerId.unref) timerId.unref()

  return () => clearInterval(timerId)
}

// ── Internal helpers ──────────────────────────────────────────────────────────

function presenceKey(workspaceId: string): string {
  return `nebula:presence:${workspaceId}`
}

export function workspaceRoomId(workspaceId: string): string {
  return `workspace:${workspaceId}`
}

export function notificationRoomId(userId: string): string {
  return `notifications:${userId}`
}

export function dmRoomId(userId1: string, userId2: string): string {
  // Deterministic room ID — same room regardless of who initiates
  const sorted = [userId1, userId2].sort()
  return `dm:${sorted[0]}:${sorted[1]}`
}
