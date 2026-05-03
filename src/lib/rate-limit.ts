import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

const redis = new Redis({
  url:   process.env.UPSTASH_REDIS_REST_URL || 'https://dummy.upstash.io',
  token: process.env.UPSTASH_REDIS_REST_TOKEN || 'dummy',
})

/**
 * General API rate limiter — 100 requests per 60 seconds per identifier.
 * Use for most API routes.
 */
export const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(100, '60 s'),
  analytics: true,
  prefix: 'DEVOCEAN:api',
})

/**
 * Strict limiter for collaboration requests — 5 per hour.
 * Prevents spam collaboration requests.
 */
export const collabRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(5, '1 h'),
  analytics: true,
  prefix: 'DEVOCEAN:collab',
})

/**
 * Message send limiter — 60 messages per minute per workspace.
 */
export const messageRatelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(60, '60 s'),
  analytics: true,
  prefix: 'DEVOCEAN:message',
})

/**
 * Check rate limit and return a 429 response if exceeded.
 * @param limiter  - which Ratelimit instance to use
 * @param identifier - usually the user's clerk_id or IP
 */
export async function checkRateLimit(
  limiter: Ratelimit,
  identifier: string
): Promise<Response | null> {
  const { success, limit, remaining, reset } = await limiter.limit(identifier)

  if (!success) {
    return Response.json(
      {
        error: 'Too many requests',
        message: 'Please slow down and try again later.',
        retryAfter: Math.ceil((reset - Date.now()) / 1000),
      },
      {
        status: 429,
        headers: {
          'X-RateLimit-Limit':     String(limit),
          'X-RateLimit-Remaining': String(remaining),
          'X-RateLimit-Reset':     String(reset),
          'Retry-After':           String(Math.ceil((reset - Date.now()) / 1000)),
        },
      }
    )
  }
  return null
}

