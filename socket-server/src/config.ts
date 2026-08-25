// ─────────────────────────────────────────────────────────────────────────────
// socket-server/src/config.ts
//
// Centralised, validated environment config.
// Server REFUSES to start if any required variable is missing.
// ─────────────────────────────────────────────────────────────────────────────

import dotenv from 'dotenv'

// PM2 may retain stale or empty environment values after a reload. The socket
// server's deployment .env must win so its Clerk credentials are complete.
dotenv.config({ override: true })

function requireEnv(key: string): string {
  const value = process.env[key]
  if (!value || value.trim() === '') {
    console.error(`[Config] ❌ Missing required environment variable: ${key}`)
    process.exit(1)
  }
  return value.trim()
}

function optionalEnv(key: string, defaultValue: string): string {
  return (process.env[key] ?? defaultValue).trim()
}

function parseIntEnv(key: string, defaultValue: number): number {
  const raw = process.env[key]
  if (!raw) return defaultValue
  const parsed = parseInt(raw, 10)
  if (isNaN(parsed)) {
    console.warn(`[Config] ⚠️ Invalid integer for ${key}, using default: ${defaultValue}`)
    return defaultValue
  }
  return parsed
}

export const config = {
  port: parseIntEnv('PORT', 3001),
  nodeEnv: optionalEnv('NODE_ENV', 'development'),
  isProduction: optionalEnv('NODE_ENV', 'development') === 'production',

  clerkSecretKey: requireEnv('CLERK_SECRET_KEY'),
  clerkPublishableKey: requireEnv('CLERK_PUBLISHABLE_KEY'),

  // Parse comma-separated origins into a validated array
  corsOrigins: requireEnv('CORS_ORIGINS')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0),

  redis: {
    host: optionalEnv('REDIS_HOST', '127.0.0.1'),
    port: parseIntEnv('REDIS_PORT', 6379),
    password: optionalEnv('REDIS_PASSWORD', '') || undefined,
  },

  rateLimit: {
    max: parseIntEnv('RATE_LIMIT_MAX', 120),
    windowMs: parseIntEnv('RATE_LIMIT_WINDOW_MS', 60_000),
  },

  // 0 = auto-detect CPU count
  workerCount: parseIntEnv('WORKER_COUNT', 0),
} as const

export type Config = typeof config
