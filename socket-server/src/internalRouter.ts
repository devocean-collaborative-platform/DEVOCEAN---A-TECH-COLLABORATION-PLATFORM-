// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/internalRouter.ts
//
// Internal HTTP server for server-to-server communication.
//
// Endpoints:
//   POST /internal/notify  → Push a notification to a user's room.
//                            Called by Next.js API route after DB insert.
//   GET  /healthz          → Health check for OCI load balancer / uptime monitor.
//
// Security:
//   - All /internal/* routes require the X-Internal-Secret header.
//   - The secret is compared using a timing-safe comparison to prevent
//     timing attacks that could leak secret length.
//   - This server binds to 127.0.0.1 only — NOT exposed to the internet.
//     All internal calls must originate from the same VM (or VPC).
// ─────────────────────────────────────────────────────────────────────────────

import http from 'http'
import crypto from 'crypto'
import type { Server as IOServer } from 'socket.io'
import { pushNotificationToUser } from './handlers/notifications'
import { validateNotification } from './validation'
import { logger } from './logger'

const INTERNAL_SECRET = process.env.INTERNAL_SECRET ?? ''

/**
 * Timing-safe string comparison to prevent secret leakage via timing attacks.
 */
function timingSafeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

/**
 * Parses the request body as JSON with a size limit.
 */
async function parseBody(req: http.IncomingMessage, maxBytes = 65_536): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let totalBytes = 0

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length
      if (totalBytes > maxBytes) {
        req.destroy()
        reject(new Error('Request body too large'))
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new Error('Invalid JSON'))
      }
    })

    req.on('error', reject)
  })
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
  })
  res.end(payload)
}

/**
 * Creates the internal HTTP server.
 * Binds to localhost:INTERNAL_PORT (default 3002).
 */
export function createInternalServer(io: IOServer): http.Server {
  const internalPort = parseInt(process.env.INTERNAL_PORT ?? '3002', 10)

  const server = http.createServer(async (req, res) => {
    try {
      // ── Health check (no auth required) ──────────────────────────────────
      if (req.method === 'GET' && req.url === '/healthz') {
        sendJson(res, 200, { status: 'ok', pid: process.pid, ts: new Date().toISOString() })
        return
      }

      // ── Auth check for all other routes ──────────────────────────────────
      const providedSecret = req.headers['x-internal-secret'] as string | undefined

      if (
        !INTERNAL_SECRET ||
        !providedSecret ||
        !timingSafeCompare(providedSecret, INTERNAL_SECRET)
      ) {
        logger.warn('[Internal] Unauthorized request', {
          url: req.url,
          method: req.method,
          ip: req.socket.remoteAddress,
        })
        sendJson(res, 401, { error: 'Unauthorized' })
        return
      }

      // ── POST /internal/notify ────────────────────────────────────────────
      if (req.method === 'POST' && req.url === '/internal/notify') {
        let body: unknown
        try {
          body = await parseBody(req)
        } catch (err) {
          sendJson(res, 400, { error: 'Invalid request body' })
          return
        }

        if (!validateNotification(body)) {
          sendJson(res, 422, { error: 'Invalid notification payload' })
          return
        }

        pushNotificationToUser(io, body.user_id, body as unknown as Record<string, unknown>)
        sendJson(res, 200, { ok: true })
        return
      }

      // ── 404 for unknown routes ─────────────────────────────────────────
      sendJson(res, 404, { error: 'Not found' })
    } catch (err) {
      logger.error('[Internal] Unhandled error in internal router', {
        error: err instanceof Error ? err.message : String(err),
      })
      sendJson(res, 500, { error: 'Internal server error' })
    }
  })

  // Bind ONLY to localhost — never expose to external network
  server.listen(internalPort, '127.0.0.1', () => {
    logger.info(`[Internal] HTTP server listening on 127.0.0.1:${internalPort}`)
  })

  return server
}
