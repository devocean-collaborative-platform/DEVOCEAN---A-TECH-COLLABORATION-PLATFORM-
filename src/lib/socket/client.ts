// ─────────────────────────────────────────────────────────────────────────────
// src/lib/socket/client.ts
//
// Singleton Socket.IO client instance for the Nebula app.
//
// Design:
// - Created ONCE per browser session (module-level singleton).
// - Does NOT auto-connect — connection is initiated by SocketProvider on auth.
// - Token is refreshed before connecting and re-supplied on reconnection
//   via the `auth` callback (called fresh on every reconnect attempt).
// - All errors surface through the standard socket 'connect_error' event.
//
// Security:
// - JWT is never stored in localStorage/sessionStorage.
// - Token is fetched fresh from Clerk on every connection/reconnect.
// - `autoConnect: false` prevents stale or anonymous connections.
// ─────────────────────────────────────────────────────────────────────────────

import { io, type Socket } from 'socket.io-client'

// Resolve server URL from env — set NEXT_PUBLIC_SOCKET_URL in Vercel dashboard
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? 'http://localhost:3001'

// Module-level singleton — one socket per browser tab
let socket: Socket | null = null
let tokenProvider: (() => Promise<string | null>) | null = null

/**
 * Registers the token provider function.
 * Must be called before getSocket() is used.
 * The function is invoked fresh on every (re)connection.
 */
export function setSocketTokenProvider(provider: () => Promise<string | null>): void {
  tokenProvider = provider
}

/**
 * Returns the singleton Socket.IO client.
 * Creates it on first call with the registered token provider.
 */
export function getSocket(): Socket {
  if (socket) return socket

  socket = io(SOCKET_URL, {
    autoConnect: false,          // Explicit connect() call from SocketProvider
    // Start with polling and upgrade to WebSocket when available. The server
    // runs one worker, so Engine.IO session affinity is guaranteed; polling
    // keeps chat connected on mobile networks that intermittently reject a
    // direct WebSocket handshake.
    transports: ['polling', 'websocket'],
    // The polling transport is reliable on constrained/mobile networks. Do
    // not repeatedly attempt an optional WebSocket upgrade that can fail at
    // the proxy/network layer and create noisy console errors.
    upgrade: false,
    reconnection: true,
    reconnectionAttempts: Infinity,        // Reconnect forever (handled by app)
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,          // Cap at 10s between retries
    randomizationFactor: 0.5,             // Jitter to spread reconnect storms
    timeout: 20_000,
    // Auth callback — called fresh on EVERY (re)connection attempt
    // This ensures expired tokens are never re-used
    auth: async (cb: (data: { token: string }) => void) => {
      const token = tokenProvider ? await tokenProvider() : null
      cb({ token: token ?? '' })
    },
  })

  return socket
}

/**
 * Cleanly disconnect and destroy the socket instance.
 * Called on sign-out.
 */
export function destroySocket(): void {
  if (socket) {
    socket.disconnect()
    socket = null
  }
  tokenProvider = null
}
