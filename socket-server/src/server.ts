// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/server.ts
//
// Main Socket.IO server — single worker mode.
// For multi-core production use, run cluster.ts instead.
//
// Architecture:
//   - Node.js HTTP server + Socket.IO attached
//   - Redis adapter (@socket.io/redis-adapter) for cross-worker pub/sub
//   - Clerk JWT auth middleware on every connection
//   - Per-connection rate limiter
//   - Workspace, Notification, and DM handlers registered per socket
//   - Graceful shutdown on SIGTERM/SIGINT
// ─────────────────────────────────────────────────────────────────────────────

import http from 'http'
import { Server as IOServer } from 'socket.io'
import { createAdapter } from '@socket.io/redis-adapter'
import Redis from 'ioredis'
import { config } from './config'
import { logger } from './logger'
import { clerkAuthMiddleware } from './auth'
import { clearRateLimit } from './rateLimiter'
import { registerWorkspaceHandlers } from './handlers/workspace'
import { registerNotificationHandlers } from './handlers/notifications'
import { registerDmHandlers } from './handlers/dm'
import { createInternalServer } from './internalRouter'

// ── Redis Clients ─────────────────────────────────────────────────────────────
// Two clients required by @socket.io/redis-adapter: one for pub, one for sub.
// Using ioredis for automatic reconnection and connection error handling.

const redisOptions = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password,
  // Reconnect with exponential backoff, cap at 10 seconds
  retryStrategy: (times: number) => Math.min(times * 100, 10_000),
  lazyConnect: false,
  enableOfflineQueue: true,
  maxRetriesPerRequest: null, // Required for blocking commands in redis-adapter
}

const pubClient = new Redis(redisOptions)
const subClient  = pubClient.duplicate()

pubClient.on('error', (err) =>
  logger.error('[Redis] Publisher client error', { error: err.message })
)
subClient.on('error', (err) =>
  logger.error('[Redis] Subscriber client error', { error: err.message })
)
pubClient.on('connect', () => logger.info('[Redis] Publisher connected'))
subClient.on('connect', () => logger.info('[Redis] Subscriber connected'))

// ── HTTP Server ───────────────────────────────────────────────────────────────
const httpServer = http.createServer((req, res) => {
  // Reject all non-socket HTTP requests on the public port
  // (Internal calls go through the separate internal server on 127.0.0.1)
  if (req.url === '/healthz' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'ok', pid: process.pid }))
    return
  }
  res.writeHead(404)
  res.end()
})

// ── Socket.IO Server ──────────────────────────────────────────────────────────
const io = new IOServer(httpServer, {
  cors: {
    origin: config.corsOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  // Prefer WebSocket; fall back to polling only if necessary
  transports: ['websocket', 'polling'],
  // Connection state recovery — replays missed events after reconnect
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000, // 2 minutes
    skipMiddlewares: false,
  },
  // Ping config — detect dead connections faster on mobile
  pingInterval: 25_000,
  pingTimeout: 20_000,
  // Max HTTP buffer size (for initial HTTP upgrade)
  maxHttpBufferSize: 1e6, // 1 MB
})

// ── Redis Adapter ─────────────────────────────────────────────────────────────
io.adapter(createAdapter(pubClient, subClient))

// ── Auth Middleware ───────────────────────────────────────────────────────────
// Runs before any event handler — rejects unauthenticated connections
io.use(clerkAuthMiddleware)

// ── Connection Handler ────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  const userId = socket.data.userId as string

  logger.info('[Server] New connection', {
    socketId: socket.id,
    userId,
    transport: socket.conn.transport.name,
  })

  // Register feature-specific event handlers
  registerWorkspaceHandlers(io, socket, pubClient)
  registerNotificationHandlers(io, socket)
  registerDmHandlers(io, socket)

  // ── Global error handler ────────────────────────────────────────────────
  socket.on('error', (err) => {
    logger.error('[Server] Socket error', {
      socketId: socket.id,
      userId,
      error: err instanceof Error ? err.message : String(err),
    })
  })

  // ── Disconnect ──────────────────────────────────────────────────────────
  socket.on('disconnect', (reason) => {
    clearRateLimit(socket.id)
    logger.info('[Server] Socket disconnected', {
      socketId: socket.id,
      userId,
      reason,
    })
  })
})

// ── Start Internal Server ─────────────────────────────────────────────────────
createInternalServer(io)

// ── Start Public Server ───────────────────────────────────────────────────────
httpServer.listen(config.port, '0.0.0.0', () => {
  logger.info(`[Server] ✅ Socket.IO listening on 0.0.0.0:${config.port}`, {
    env: config.nodeEnv,
    pid: process.pid,
    corsOrigins: config.corsOrigins,
  })
})

// ── Graceful Shutdown ─────────────────────────────────────────────────────────
// Allows in-flight requests to complete before process exit.
// PM2 sends SIGINT; systemd sends SIGTERM.

let isShuttingDown = false

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return
  isShuttingDown = true

  logger.info(`[Server] ${signal} received — graceful shutdown initiated`)

  // Stop accepting new connections
  httpServer.close()
  io.close()

  // Close Redis connections
  await pubClient.quit().catch(() => pubClient.disconnect())
  await subClient.quit().catch(() => subClient.disconnect())

  logger.info('[Server] Shutdown complete')
  process.exit(0)
}

process.on('SIGTERM', () => void shutdown('SIGTERM'))
process.on('SIGINT',  () => void shutdown('SIGINT'))

// ── Unhandled rejection guard ─────────────────────────────────────────────────
process.on('unhandledRejection', (reason) => {
  logger.error('[Server] Unhandled promise rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
  })
  // Do NOT exit — log and continue. PM2 will restart on true crashes.
})

process.on('uncaughtException', (err) => {
  logger.error('[Server] Uncaught exception — restarting', { error: err.message })
  process.exit(1) // PM2 will restart the process
})

export { io, pubClient }
