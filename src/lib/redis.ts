import { Redis } from '@upstash/redis'

export const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : null

/**
 * Cache-Aside helper.
 * On cache hit → returns immediately (~1ms latency).
 * On cache miss → fetches from source, stores in Redis, returns fresh data.
 * Falls back to direct fetch if Redis is unavailable.
 */
export async function getCachedData<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number = 60
): Promise<T> {
  if (!redis) return fetcher()

  try {
    const cached = await redis.get(key)
    if (cached !== null && cached !== undefined) {
      return cached as T
    }

    const fresh = await fetcher()
    await redis.set(key, fresh, { ex: ttl })
    return fresh
  } catch (error) {
    console.error(`[Redis] Cache error for key "${key}":`, error)
    return fetcher()
  }
}

/**
 * Invalidate one or more cache keys (e.g., after a POST/PUT/DELETE).
 * Safe to call even if Redis is unavailable.
 */
export async function invalidateCache(...keys: string[]): Promise<void> {
  if (!redis || keys.length === 0) return
  try {
    await redis.del(...keys)
  } catch (err) {
    console.warn('[Redis] invalidateCache failed (non-fatal):', err)
  }
}

/**
 * Invalidate all keys that match a given prefix using SCAN.
 * Use sparingly — for feed-level invalidation (e.g., all expertise-hub pages).
 */
export async function invalidateCacheByPrefix(prefix: string): Promise<void> {
  if (!redis) return
  try {
    let cursor: any = 0
    do {
      const result = await redis.scan(cursor, { match: `${prefix}*`, count: 100 })
      cursor = result[0]
      const keys = result[1] as string[]
      if (keys.length > 0) await redis.del(...keys)
    } while (cursor !== 0 && cursor !== '0')
  } catch (err) {
    console.warn('[Redis] invalidateCacheByPrefix failed (non-fatal):', err)
  }
}
