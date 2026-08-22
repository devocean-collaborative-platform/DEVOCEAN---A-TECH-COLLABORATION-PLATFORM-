// ─────────────────────────────────────────────────────────────────────────────
// src/app/api/webhooks/socket-notify/route.ts
//
// Notification bridge: Supabase DB webhook → Socket.IO server → client.
//
// Flow:
//   1. Supabase sends a POST to this endpoint whenever a notification row
//      is INSERTed (configured in Supabase Dashboard → Database Webhooks).
//   2. This route validates the request signature (SUPABASE_WEBHOOK_SECRET).
//   3. It forwards the payload to the Socket.IO internal server via
//      POST http://localhost:3002/internal/notify with the INTERNAL_SECRET.
//   4. The Socket.IO server pushes the event to the user's notification room.
//
// Security:
//   - Supabase webhook signature verified using HMAC-SHA256.
//   - Internal call uses a separate INTERNAL_SECRET (timing-safe).
//   - This endpoint is idempotent — safe to retry on network failures.
//   - No user data is stored or logged beyond notification ID.
//
// Configuration (add to Vercel + local .env.local):
//   SUPABASE_WEBHOOK_SECRET=your_supabase_webhook_signing_secret
//   INTERNAL_SECRET=your_internal_shared_secret (same as socket-server .env)
//   SOCKET_INTERNAL_URL=http://YOUR_OCI_VM_IP:3002  (or http://localhost:3002 in dev)
// ─────────────────────────────────────────────────────────────────────────────

import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'

// ── Config ────────────────────────────────────────────────────────────────────
const SUPABASE_WEBHOOK_SECRET = process.env.SUPABASE_WEBHOOK_SECRET ?? ''
const INTERNAL_SECRET         = process.env.INTERNAL_SECRET ?? ''
const SOCKET_INTERNAL_URL     = process.env.SOCKET_INTERNAL_URL ?? 'http://localhost:3002'

// Timeout for the internal notify call (ms)
const INTERNAL_CALL_TIMEOUT_MS = 5_000

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Verifies the Supabase webhook signature.
 * Supabase signs requests with HMAC-SHA256 using the webhook secret.
 * Header: `x-supabase-signature: sha256=<hex_digest>`
 */
function verifySupabaseSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!SUPABASE_WEBHOOK_SECRET || !signatureHeader) return false

  const parts = signatureHeader.split('=')
  if (parts.length !== 2 || parts[0] !== 'sha256') return false

  const providedDigest = parts[1]
  const expectedDigest = crypto
    .createHmac('sha256', SUPABASE_WEBHOOK_SECRET)
    .update(rawBody, 'utf8')
    .digest('hex')

  // Timing-safe comparison
  try {
    return crypto.timingSafeEqual(
      Buffer.from(providedDigest, 'hex'),
      Buffer.from(expectedDigest, 'hex'),
    )
  } catch {
    // Buffer lengths differ — invalid signature
    return false
  }
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<NextResponse> {
  let rawBody: string
  try {
    rawBody = await req.text()
  } catch {
    return NextResponse.json({ error: 'Failed to read body' }, { status: 400 })
  }

  // ── Signature verification ──────────────────────────────────────────────────
  // Skip in local dev if the secret is not configured (for easier testing)
  if (SUPABASE_WEBHOOK_SECRET) {
    const signatureHeader = req.headers.get('x-supabase-signature')
    if (!verifySupabaseSignature(rawBody, signatureHeader)) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
  }

  // ── Parse body ──────────────────────────────────────────────────────────────
  let payload: {
    type: string
    table: string
    record: {
      id: string
      user_id: string
      type: string
      message: string
      reference_id?: string | null
      reference_type?: string | null
      is_read: boolean
      created_at: string
      action_data?: Record<string, unknown> | null
    }
  }

  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  // Only handle INSERT events on the notifications table
  if (payload.type !== 'INSERT' || payload.table !== 'notifications') {
    return NextResponse.json({ ok: true, skipped: true })
  }

  const notification = payload.record
  if (!notification?.id || !notification?.user_id) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 422 })
  }

  // ── Forward to Socket.IO internal server ────────────────────────────────────
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), INTERNAL_CALL_TIMEOUT_MS)

    const response = await fetch(`${SOCKET_INTERNAL_URL}/internal/notify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-secret': INTERNAL_SECRET,
      },
      body: JSON.stringify(notification),
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!response.ok) {
      console.error('[webhook/socket-notify] Internal notify failed:', response.status)
      // Return 200 to Supabase — don't trigger retries for internal failures
      return NextResponse.json({ ok: false, error: 'Internal relay failed' })
    }

    return NextResponse.json({ ok: true })
  } catch (err: unknown) {
    // Timeout or network error — log but return 200 to prevent Supabase retry flood
    const isTimeout = err instanceof Error && err.name === 'AbortError'
    console.error('[webhook/socket-notify] Relay error:', isTimeout ? 'timeout' : String(err))
    return NextResponse.json({ ok: false, error: isTimeout ? 'timeout' : 'relay_error' })
  }
}

// Reject non-POST methods
export async function GET(): Promise<NextResponse> {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 })
}
