import { Redis } from '@upstash/redis'

export const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    })
  : null

export async function getCachedData<T>(key: string, fetcher: () => Promise<T>, ttl: number = 60): Promise<T> {
  if (!redis) return fetcher()

  try {
    const cached = await redis.get(key)
    if (cached) {
      return cached as T
    }

    const fresh = await fetcher()
    await redis.set(key, fresh, { ex: ttl })
    return fresh
  } catch (error) {
    console.error(`Redis cache error for key ${key}:`, error)
    return fetcher()
  }
}
