// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/handlers/workspace.ts
//
// Handles all workspace real-time events:
//   - join:workspace         → join workspace room, track presence
//   - workspace:message      → relay encrypted message to room (never parsed)
//   - workspace:message_edited → relay edit to room
//   - workspace:message_deleted → relay delete to room
//   - workspace:reaction     → relay reaction to room
//   - workspace:typing       → relay typing indicator to room
//   - workspace:poll_vote    → relay poll vote to room
//
// Security model:
//   - Socket must be authenticated (userId on socket.data) before handlers run.
//   - sender_id in message payloads is ALWAYS overwritten with socket.data.userId
//     to prevent client-side impersonation.
//   - Content (ciphertext) is relayed opaquely — server never decrypts.
//   - Room join authorisation: workspaceId must be a valid UUID (validated).
//     DB-level authorisation is enforced by Supabase RLS on reads/writes;
//     the socket server only handles the real-time relay layer.
// ─────────────────────────────────────────────────────────────────────────────

import type { Server, Socket } from 'socket.io'
import type { Redis } from 'ioredis'
import {
  userJoinedWorkspace,
  userLeftWorkspace,
  startPresenceHeartbeat,
  workspaceRoomId,
} from '../presence'
import { isAllowed } from '../rateLimiter'
import {
  validateJoinWorkspace,
  validateWorkspaceMessage,
  validateMessageEdited,
  validateMessageDeleted,
  validateReaction,
  validateTyping,
} from '../validation'
import { logger } from '../logger'

export function registerWorkspaceHandlers(
  io: Server,
  socket: Socket,
  redis: Redis,
): void {
  // Track which workspaces this socket has joined (for cleanup on disconnect)
  const joinedWorkspaces = new Set<string>()
  const heartbeatCleanups: (() => void)[] = []

  // ── join:workspace ──────────────────────────────────────────────────────────
  socket.on('join:workspace', async (payload: unknown) => {
    if (!isAllowed(socket)) return
    if (!validateJoinWorkspace(payload)) return

    const { workspaceId } = payload
    const userId = socket.data.userId as string
    const roomId = workspaceRoomId(workspaceId)

    // Idempotent — safe to call multiple times
    if (!joinedWorkspaces.has(workspaceId)) {
      await socket.join(roomId)
      joinedWorkspaces.add(workspaceId)

      // Track presence in Redis and broadcast to room
      await userJoinedWorkspace(redis, io, workspaceId, userId, socket.id)

      // Start heartbeat to keep presence alive
      const cleanup = startPresenceHeartbeat(redis, workspaceId, userId, socket.id)
      heartbeatCleanups.push(cleanup)

      logger.info('[Workspace] Socket joined room', { socketId: socket.id, userId, workspaceId })
    }

    // Acknowledge join to the connecting client
    socket.emit('workspace:joined', { workspaceId })
  })

  // ── workspace:message ───────────────────────────────────────────────────────
  // Server is a pure relay — it never decrypts content.
  // sender_id is ALWAYS stamped from the verified JWT, never trusted from client.
  socket.on('workspace:message', (payload: unknown) => {
    if (!isAllowed(socket)) return
    if (!validateWorkspaceMessage(payload)) return

    const userId = socket.data.userId as string
    const roomId = workspaceRoomId(payload.workspace_id)

    // Security: overwrite sender_id with server-verified userId
    const safePayload = {
      ...payload,
      sender_id: userId,
      // Strip any client-injected fields that could tamper with store state
      decryptedContent: undefined,
    }

    // Broadcast to all OTHER sockets in the room (excludes sender)
    socket.to(roomId).emit('workspace:message', safePayload)

    logger.debug('[Workspace] Message relayed', {
      workspaceId: payload.workspace_id,
      messageId: payload.id,
      userId,
    })
  })

  // ── workspace:message_edited ────────────────────────────────────────────────
  socket.on('workspace:message_edited', (payload: unknown) => {
    if (!isAllowed(socket)) return
    if (!validateMessageEdited(payload)) return

    const roomId = workspaceRoomId(payload.workspace_id)

    // Never relay decryptedContent — force null to ensure client-side decryption
    const safePayload = {
      ...payload,
      decryptedContent: null,
      is_edited: true,
    }

    socket.to(roomId).emit('workspace:message_edited', safePayload)
  })

  // ── workspace:message_deleted ───────────────────────────────────────────────
  socket.on('workspace:message_deleted', (payload: unknown) => {
    if (!isAllowed(socket)) return
    if (!validateMessageDeleted(payload)) return

    const roomId = workspaceRoomId(payload.workspace_id)
    socket.to(roomId).emit('workspace:message_deleted', { messageId: payload.messageId })
  })

  // ── workspace:reaction ──────────────────────────────────────────────────────
  socket.on('workspace:reaction', (payload: unknown) => {
    if (!isAllowed(socket)) return
    if (!validateReaction(payload)) return

    const userId = socket.data.userId as string
    const roomId = workspaceRoomId(payload.workspace_id)

    // If adding a reaction, overwrite user_id with server-verified userId
    let safePayload = { ...payload }
    if (payload.action === 'added' && payload.reaction) {
      safePayload = {
        ...payload,
        reaction: { ...payload.reaction, user_id: userId },
      }
    }

    socket.to(roomId).emit('workspace:reaction', safePayload)
  })

  // ── workspace:typing ────────────────────────────────────────────────────────
  // High-frequency event — validated but not logged to avoid log spam
  socket.on('workspace:typing', (payload: unknown) => {
    if (!isAllowed(socket)) return
    if (!validateTyping(payload)) return

    const userId = socket.data.userId as string
    const roomId = workspaceRoomId(payload.workspace_id)

    // Overwrite user_id with server-verified identity
    const safePayload = {
      user_id: userId,
      name: payload.name,
      avatar_url: payload.avatar_url ?? null,
      is_typing: payload.is_typing,
    }

    socket.to(roomId).emit('workspace:typing', safePayload)
  })

  // ── workspace:poll_vote ─────────────────────────────────────────────────────
  socket.on('workspace:poll_vote', (payload: unknown) => {
    if (!isAllowed(socket)) return

    // Basic shape check — poll votes don't carry encrypted content
    if (!payload || typeof payload !== 'object') return
    const p = payload as Record<string, unknown>
    if (typeof p.poll_id !== 'string' || typeof p.workspace_id !== 'string') return

    const roomId = workspaceRoomId(p.workspace_id as string)
    socket.to(roomId).emit('workspace:poll_vote', { poll_id: p.poll_id, responses: p.responses })
  })

  // ── Cleanup on disconnect ───────────────────────────────────────────────────
  socket.on('disconnect', async () => {
    // Stop all heartbeat intervals
    heartbeatCleanups.forEach((cleanup) => cleanup())

    // Remove presence from all joined workspaces
    const userId = socket.data.userId as string
    for (const workspaceId of joinedWorkspaces) {
      await userLeftWorkspace(redis, io, workspaceId, userId)
    }

    logger.info('[Workspace] Socket disconnected, cleaned up', {
      socketId: socket.id,
      userId,
      workspaces: [...joinedWorkspaces],
    })
  })
}
