import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';

export let ratelimit: Ratelimit | null = null;
export let collabRatelimit: Ratelimit | null = null;
export let messageRatelimit: Ratelimit | null = null;

if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  const redis = Redis.fromEnv();
  
  // Create a new ratelimiter, that allows 100 requests per 60 seconds
  ratelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(100, '60 s'),
    analytics: true,
  });

  // Limiter for collaboration requests (e.g. 10 per hour)
  collabRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, '60 m'),
    analytics: true,
  });

  // Limiter for messages (e.g. 50 per minute)
  messageRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(50, '60 s'),
    analytics: true,
  });
}

/**
 * checkRateLimit
 * 
 * Supports two signatures:
 * 1. checkRateLimit(ip: string) -> Used in middleware, returns { success, limit, ... }
 * 2. checkRateLimit(limiter: Ratelimit | null, identifier: string) -> Used in API routes, returns NextResponse if limited, null if allowed
 */
export async function checkRateLimit(limiterOrIp: Ratelimit | null | string, identifier?: string): Promise<any> {
  // Overload 1: Called with a string (from middleware)
  if (typeof limiterOrIp === 'string') {
    const ip = limiterOrIp;
    if (!ratelimit) {
      return { success: true };
    }
    try {
      const { success, limit, reset, remaining } = await ratelimit.limit(ip);
      return { success, limit, reset, remaining };
    } catch (error) {
      console.error('Rate limit error:', error);
      return { success: true };
    }
  }

  // Overload 2: Called with a limiter and identifier (from API routes)
  const limiter = limiterOrIp as Ratelimit | null;
  const ip = identifier || 'anonymous';

  if (!limiter) {
    return null; // Return null so the route proceeds
  }

  try {
    const { success, limit, reset, remaining } = await limiter.limit(ip);
    if (!success) {
      return NextResponse.json(
        { error: 'Too Many Requests', message: 'You have exceeded the rate limit. Please try again later.' },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': limit.toString(),
            'X-RateLimit-Remaining': remaining.toString(),
            'X-RateLimit-Reset': reset.toString(),
          },
        }
      );
    }
    // Return null on success so the route proceeds
    return null;
  } catch (error) {
    console.error('Rate limit error:', error);
    // Fail open if Redis fails
    return null;
  }
}
