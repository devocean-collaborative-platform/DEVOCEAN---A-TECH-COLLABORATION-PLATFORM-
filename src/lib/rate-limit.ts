import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';

// ─────────────────────────────────────────────────────────────────────────────
// Rate Limiter Instances
//
// Strategy:
//  • Public / read-heavy endpoints  → generous limits (per IP)
//  • Authenticated write actions    → moderate limits (per userId — not IP,
//                                     so shared IPs like offices/hostels don't
//                                     block legitimate users)
//  • Security-sensitive endpoints   → strict limits (per IP or userId)
//
// All limiters use sliding-window algorithm for smooth, fair distribution.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * General authenticated-action limiter (per userId).
 * Used for: profile updates, likes, follows, workspace reads, etc.
 * 200 requests / 60 seconds — covers normal browsing + interaction.
 */
export let ratelimit: Ratelimit | null = null;

/**
 * Public read limiter (per IP).
 * Used for: public feeds, listings, hiring posts, profiles, opinions.
 * 500 requests / 60 seconds — very generous; won't affect real users.
 */
export let publicReadRatelimit: Ratelimit | null = null;

/**
 * Search limiter (per userId or IP).
 * Used for: /api/search, /api/search-users-opinions
 * 60 requests / 60 seconds — prevents scraping while allowing fast typing.
 */
export let searchRatelimit: Ratelimit | null = null;

/**
 * Write / create action limiter (per userId).
 * Used for: create post, create project, submit proposal, post opinion, etc.
 * 20 requests / 60 seconds — prevents spam while allowing normal usage.
 */
export let writeRatelimit: Ratelimit | null = null;

/**
 * Message limiter (per userId).
 * Used for: /api/messages/send, /api/messages/direct
 * 60 requests / 60 seconds — allows fast chat without abuse.
 */
export let messageRatelimit: Ratelimit | null = null;

/**
 * Collaboration / invite limiter (per userId).
 * Used for: workspace invites, collab requests, respond actions.
 * 10 requests / 60 minutes — strict; these are high-intent actions.
 */
export let collabRatelimit: Ratelimit | null = null;

/**
 * Auth / login limiter (per IP).
 * Used for: sign-in, sign-up, onboarding webhook.
 * 10 requests / 60 seconds — strict to prevent brute-force.
 */
export let authRatelimit: Ratelimit | null = null;

/**
 * Upload limiter (per userId).
 * Used for: /api/upload/*, /api/media/*
 * 10 requests / 60 seconds — protects R2/S3 storage costs.
 */
export let uploadRatelimit: Ratelimit | null = null;

if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  const redis = Redis.fromEnv();

  ratelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(200, '60 s'),
    analytics: true,
    prefix: 'rl:general',
  });

  publicReadRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(500, '60 s'),
    analytics: true,
    prefix: 'rl:public-read',
  });

  searchRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(60, '60 s'),
    analytics: true,
    prefix: 'rl:search',
  });

  writeRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(20, '60 s'),
    analytics: true,
    prefix: 'rl:write',
  });

  messageRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(60, '60 s'),
    analytics: true,
    prefix: 'rl:messages',
  });

  collabRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, '60 m'),
    analytics: true,
    prefix: 'rl:collab',
  });

  authRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, '60 s'),
    analytics: true,
    prefix: 'rl:auth',
  });

  uploadRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, '60 s'),
    analytics: true,
    prefix: 'rl:upload',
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
