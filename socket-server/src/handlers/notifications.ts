// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/handlers/notifications.ts
//
// Handles real-time notification delivery.
//
// Flow:
//   1. Client calls join:notifications → joins their private notification room.
//   2. Supabase DB trigger (via Next.js API route webhook) calls
//      POST /internal/notify on this server with the notification payload.
//   3. Server validates the payload and emits to the user's private room.
//
// Security:
//   - Each user can ONLY join their own notification room (userId from JWT).
//   - The /internal/notify endpoint is protected by a shared secret
//     (INTERNAL_SECRET) — only the Next.js server can call it.
//   - Notification payloads are validated before relay.
// ─────────────────────────────────────────────────────────────────────────────

import type { Server, Socket } from 'socket.io'
import { isAllowed } from '../rateLimiter'
import { notificationRoomId } from '../presence'
import { logger } from '../logger'

export function registerNotificationHandlers(
  _io: Server,
  socket: Socket,
): void {
  // ── join:notifications ──────────────────────────────────────────────────────
  // Client must join their own notification room to receive push notifications.
  // We derive the room from socket.data.userId (JWT) — client cannot inject
  // a different userId to listen to another user's notifications.
  socket.on('join:notifications', async () => {
    if (!isAllowed(socket)) return

    const userId = socket.data.userId as string
    const roomId = notificationRoomId(userId)

    await socket.join(roomId)

    logger.info('[Notifications] Socket joined notification room', {
      socketId: socket.id,
      userId,
    })

    socket.emit('notifications:joined', { userId })
  })
}

/**
 * Called by the internal HTTP webhook handler to push a notification
 * to a specific user's room. This is NOT a socket event — it's called
 * server-side from the /internal/notify route.
 */
export function pushNotificationToUser(
  io: Server,
  userId: string,
  notification: Record<string, unknown>,
): void {
  const roomId = notificationRoomId(userId)
  io.to(roomId).emit('notification:new', notification)

  logger.debug('[Notifications] Pushed notification to room', {
    userId,
    notificationId: notification.id,
    type: notification.type,
  })
}
