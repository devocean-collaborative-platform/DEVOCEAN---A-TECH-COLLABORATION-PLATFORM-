// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/auth.ts
//
// Clerk JWT verification middleware for Socket.IO.
//
// Security model:
// - Client sends Clerk session JWT in the `auth.token` handshake field.
// - We verify it NETWORKLESSLY using @clerk/backend's createClerkClient.
//   This is a pure cryptographic check — zero Clerk API calls per request.
// - On failure, the socket connection is rejected immediately with a
//   descriptive error code (no internal details leaked to client).
// - Verified userId and sessionId are stamped onto socket.data for all
//   subsequent handlers — no re-verification needed per event.
// ─────────────────────────────────────────────────────────────────────────────

import { createClerkClient } from '@clerk/backend'
import type { Socket } from 'socket.io'
import { config } from './config'
import { logger } from './logger'

// Single Clerk client instance — reused across all verifications
const clerk = createClerkClient({ 
  secretKey: config.clerkSecretKey,
  publishableKey: config.clerkPublishableKey
})

// Type for Clerk token payload (minimum fields we need)
interface ClerkTokenPayload {
  userId?: string | null
  sessionId?: string | null
  [key: string]: unknown
}

export interface AuthenticatedSocket extends Socket {
  data: {
    userId: string
    sessionId: string
    [key: string]: unknown
  }
}

/**
 * Socket.IO middleware that authenticates every incoming connection.
 * Rejects with a standardised error if the JWT is missing, expired, or invalid.
 */
export async function clerkAuthMiddleware(
  socket: Socket,
  next: (err?: Error) => void,
): Promise<void> {
  try {
    const token = socket.handshake.auth?.token as string | undefined

    if (!token || typeof token !== 'string' || token.trim() === '') {
      logger.warn('[Auth] Connection rejected — missing token', {
        socketId: socket.id,
        ip: socket.handshake.address,
      })
      return next(new Error('AUTH_MISSING_TOKEN'))
    }

    // Verify the JWT using Clerk's backend SDK.
    // authenticateRequest performs cryptographic verification using the JWKS endpoint.
    // Results are cached — subsequent calls are near-instant.
    const requestState = await clerk.authenticateRequest(
      new Request('https://placeholder.local', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      { secretKey: config.clerkSecretKey }
    )

    if (!requestState.isSignedIn || !requestState.toAuth) {
      logger.warn('[Auth] Connection rejected — not signed in', { socketId: socket.id })
      return next(new Error('AUTH_INVALID_TOKEN'))
    }

    const tokenPayload = requestState.toAuth() as unknown as ClerkTokenPayload

    if (!tokenPayload.userId) {
      logger.warn('[Auth] Connection rejected — token has no subject', { socketId: socket.id })
      return next(new Error('AUTH_INVALID_TOKEN'))
    }

    // Stamp verified identity onto socket.data — available in all event handlers
    socket.data.userId    = tokenPayload.userId
    socket.data.sessionId = tokenPayload.sessionId ?? 'unknown'

    logger.debug('[Auth] ✅ Connection authenticated', {
      socketId: socket.id,
      userId: tokenPayload.userId,
    })

    next()
  } catch (err: unknown) {
    // Deliberately vague error sent to client — never leak internal details
    const isExpired = err instanceof Error && err.message.toLowerCase().includes('expired')
    const code = isExpired ? 'AUTH_TOKEN_EXPIRED' : 'AUTH_INVALID_TOKEN'

    logger.warn('[Auth] Connection rejected — verification failed', {
      socketId: socket.id,
      reason: err instanceof Error ? err.message : 'unknown',
    })

    next(new Error(code))
  }
}
