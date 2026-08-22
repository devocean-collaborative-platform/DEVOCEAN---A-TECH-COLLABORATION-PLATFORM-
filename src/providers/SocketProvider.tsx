'use client'

// ─────────────────────────────────────────────────────────────────────────────
// src/providers/SocketProvider.tsx
//
// Global Socket.IO connection provider.
//
// Responsibilities:
// - Initialises the socket connection once the user is authenticated.
// - Disconnects on sign-out or when the component unmounts.
// - Joins the user's private notification room on connect.
// - Exposes socket connection state via SocketContext.
// - Handles connect_error to surface auth failures gracefully.
//
// Usage:
//   Wrap your authenticated layout with <SocketProvider>.
//   Consume with useSocketContext() in any client component.
// ─────────────────────────────────────────────────────────────────────────────

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from 'react'
import { useAuth } from '@clerk/nextjs'
import { getSocket, setSocketTokenProvider, destroySocket } from '@/lib/socket/client'
import type { Socket } from 'socket.io-client'

// ── Context ───────────────────────────────────────────────────────────────────

interface SocketContextValue {
  socket: Socket | null
  isConnected: boolean
  /** True while the socket is attempting to connect/reconnect */
  isConnecting: boolean
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  isConnected: false,
  isConnecting: false,
})

export function useSocketContext(): SocketContextValue {
  return useContext(SocketContext)
}

// ── Provider ──────────────────────────────────────────────────────────────────

interface SocketProviderProps {
  children: React.ReactNode
  /** Supabase UUID of the authenticated user (not Clerk ID) */
  userId: string | null | undefined
}

export function SocketProvider({ children, userId }: SocketProviderProps) {
  const { getToken, isSignedIn } = useAuth()
  const [isConnected, setIsConnected] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const joinedNotifRef = useRef(false)

  // Stable token provider — always fetches a fresh Clerk JWT
  const tokenProvider = useCallback(async (): Promise<string | null> => {
    try {
      return await getToken()
    } catch {
      return null
    }
  }, [getToken])

  useEffect(() => {
    // Only connect when the user is authenticated and we have their Supabase UUID
    if (!isSignedIn || !userId) {
      // Sign-out: destroy socket cleanly
      if (socketRef.current) {
        destroySocket()
        socketRef.current = null
        joinedNotifRef.current = false
        setIsConnected(false)
        setIsConnecting(false)
      }
      return
    }

    // Register the fresh-token provider before connecting
    setSocketTokenProvider(tokenProvider)

    const socket = getSocket()
    socketRef.current = socket

    // ── Event handlers ────────────────────────────────────────────────────────

    const onConnect = () => {
      setIsConnected(true)
      setIsConnecting(false)

      // Join private notification room on (re)connect
      if (!joinedNotifRef.current) {
        socket.emit('join:notifications')
        joinedNotifRef.current = true
      }
    }

    const onDisconnect = (reason: string) => {
      setIsConnected(false)
      joinedNotifRef.current = false

      // If server forcibly closed — don't mark as connecting (server rejected us)
      if (reason === 'io server disconnect') {
        setIsConnecting(false)
      } else {
        // Network drop — socket will auto-reconnect
        setIsConnecting(true)
      }
    }

    const onConnectError = (err: Error) => {
      setIsConnected(false)
      setIsConnecting(true) // Will retry

      const code = err.message
      if (code === 'AUTH_TOKEN_EXPIRED') {
        // Token expired mid-session — socket will retry with a fresh token
        console.warn('[SocketProvider] Token expired — reconnecting with fresh token')
      } else if (code === 'AUTH_MISSING_TOKEN' || code === 'AUTH_INVALID_TOKEN') {
        console.error('[SocketProvider] Auth failed:', code)
      }
    }

    const onReconnect = () => {
      joinedNotifRef.current = false // Re-join rooms on reconnect
    }

    socket.on('connect',        onConnect)
    socket.on('disconnect',     onDisconnect)
    socket.on('connect_error',  onConnectError)
    socket.on('reconnect',      onReconnect)

    // Initiate connection
    if (!socket.connected) {
      setIsConnecting(true)
      socket.connect()
    }

    return () => {
      socket.off('connect',        onConnect)
      socket.off('disconnect',     onDisconnect)
      socket.off('connect_error',  onConnectError)
      socket.off('reconnect',      onReconnect)
      // Don't destroy socket on provider unmount — it's a singleton.
      // destroySocket() is called on sign-out above.
    }
  }, [isSignedIn, userId, tokenProvider])

  const contextValue: SocketContextValue = {
    socket: socketRef.current,
    isConnected,
    isConnecting,
  }

  return (
    <SocketContext.Provider value={contextValue}>
      {children}
    </SocketContext.Provider>
  )
}
