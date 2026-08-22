// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/handlers/dm.ts
//
// Handles Direct Message (DM) real-time relay.
//
// Flow:
//   1. Client calls join:dm with otherUserId → joins their shared DM room.
//   2. Client emits dm:message with encrypted ciphertext payload.
//   3. Server validates, stamps sender_id from JWT, relays to DM room.
//   4. Receiver decrypts client-side using their DM key.
//
// Security:
//   - DM room ID is deterministic: sorted(userId1, userId2) — no spoofing.
//   - sender_id is ALWAYS overwritten from socket.data.userId.
//   - Server never decrypts DM content — pure relay of ciphertext.
//   - A user can only join rooms involving their own userId.
// ─────────────────────────────────────────────────────────────────────────────

import type { Server, Socket } from 'socket.io'
import { isAllowed } from '../rateLimiter'
import { dmRoomId, notificationRoomId } from '../presence'
import { validateJoinDm, validateDmMessage } from '../validation'
import { logger } from '../logger'

export function registerDmHandlers(
  io: Server,
  socket: Socket,
): void {
  const joinedDmRooms = new Set<string>()

  // ── join:dm ─────────────────────────────────────────────────────────────────
  // Joins the shared DM room between the authenticated user and `otherUserId`.
  // The room ID is deterministic (sorted UUIDs) so both parties join the same room.
  socket.on('join:dm', async (payload: unknown) => {
    if (!isAllowed(socket)) return
    if (!validateJoinDm(payload)) return

    const userId = socket.data.userId as string
    const { otherUserId } = payload

    // Prevent joining a DM room with yourself
    if (userId === otherUserId) {
      socket.emit('error', { code: 'DM_SELF_JOIN', message: 'Cannot join DM with yourself.' })
      return
    }

    const roomId = dmRoomId(userId, otherUserId)

    if (!joinedDmRooms.has(roomId)) {
      await socket.join(roomId)
      joinedDmRooms.add(roomId)

      logger.info('[DM] Socket joined DM room', {
        socketId: socket.id,
        userId,
        otherUserId,
        roomId,
      })
    }

    socket.emit('dm:joined', { roomId, otherUserId })
  })

  // ── dm:message ──────────────────────────────────────────────────────────────
  socket.on('dm:message', (payload: unknown) => {
    if (!isAllowed(socket)) return
    if (!validateDmMessage(payload)) return

    const userId = socket.data.userId as string

    // Ensure sender is the authenticated user
    if (payload.sender_id !== userId) {
      logger.warn('[DM] sender_id mismatch — overwriting with verified userId', {
        claimed: payload.sender_id,
        verified: userId,
      })
    }

    const roomId = dmRoomId(userId, payload.receiver_id)

    // Verify the socket has actually joined this room (prevents room injection)
    if (!joinedDmRooms.has(roomId)) {
      logger.warn('[DM] Message rejected — socket not in room', {
        socketId: socket.id,
        userId,
        roomId,
      })
      socket.emit('error', { code: 'DM_NOT_JOINED', message: 'Join the DM room first.' })
      return
    }

    // Stamp server-verified sender_id — client value is never trusted
    const safePayload = {
      ...payload,
      sender_id: userId,
      decryptedContent: undefined, // Never relay any plaintext
    }

    // Emit to both parties in the room (socket.to excludes sender, io.to includes all)
    io.to(roomId).emit('dm:message', safePayload)

    // Also push a notification event to the receiver's notification room
    // so the notification bell updates in real-time
    const receiverNotifRoom = notificationRoomId(payload.receiver_id)
    io.to(receiverNotifRoom).emit('dm:notification', {
      sender_id: userId,
      receiver_id: payload.receiver_id,
      message_id: payload.id,
    })

    logger.debug('[DM] Message relayed', {
      messageId: payload.id,
      from: userId,
      to: payload.receiver_id,
    })
  })

  // ── dm:typing ───────────────────────────────────────────────────────────────
  socket.on('dm:typing', (payload: unknown) => {
    if (!isAllowed(socket)) return

    if (!payload || typeof payload !== 'object') return
    const p = payload as Record<string, unknown>
    if (typeof p.otherUserId !== 'string') return

    const userId = socket.data.userId as string
    const roomId = dmRoomId(userId, p.otherUserId as string)

    if (!joinedDmRooms.has(roomId)) return

    // Relay typing to the other person only
    socket.to(roomId).emit('dm:typing', {
      user_id: userId,
      is_typing: p.is_typing === true,
    })
  })
}
