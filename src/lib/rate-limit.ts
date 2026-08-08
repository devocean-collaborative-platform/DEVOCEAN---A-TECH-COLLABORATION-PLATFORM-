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
 * 800 requests / 60 seconds — very generous; real users won't hit this.
 * Raised from 500 → 800 to allow realistic concurrent read load.
 */
export let publicReadRatelimit: Ratelimit | null = null;

/**
 * Search limiter (per userId or IP).
 * Used for: /api/search, /api/search-users-opinions
 * 100 requests / 60 seconds — prevents scraping while allowing fast typing.
 * Raised from 60 → 100 to allow power users / autocomplete heavy usage.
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
 * 120 requests / 60 seconds — allows fast real-time chat without abuse.
 * Raised from 60 → 120 because DevOcean is collaboration-first.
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

/**
 * Notification read limiter (per userId).
 * Used for: /api/notifications (GET polling)
 * 30 requests / 60 seconds — prevents notification endpoint hammering.
 * Polling clients should use Supabase Realtime instead of polling.
 */
export let notificationRatelimit: Ratelimit | null = null;

/**
 * GitHub sync limiter (per userId).
 * Used for: /api/github/sync, /api/sync/*
 * 5 requests / 60 minutes — GitHub API has a 5000 req/hr quota.
 * This prevents one user from exhausting the shared quota.
 */
export let githubSyncRatelimit: Ratelimit | null = null;

if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
  const redis = Redis.fromEnv();

  ratelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(200, '60 s'),
    analytics: true,
    prefix: 'rl:general',
  });

  // Raised 500 → 800: public reads should be very open for discovery
  publicReadRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(800, '60 s'),
    analytics: true,
    prefix: 'rl:public-read',
  });

  // Raised 60 → 100: supports autocomplete and power searchers
  searchRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(100, '60 s'),
    analytics: true,
    prefix: 'rl:search',
  });

  writeRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(20, '60 s'),
    analytics: true,
    prefix: 'rl:write',
  });

  // Raised 60 → 120: DevOcean is collaboration-heavy; chat is high-frequency
  messageRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(120, '60 s'),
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

  // NEW: notification endpoint guard
  notificationRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(30, '60 s'),
    analytics: true,
    prefix: 'rl:notifications',
  });

  // NEW: GitHub sync quota guard (per-user)
  githubSyncRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '60 m'),
    analytics: true,
    prefix: 'rl:github-sync',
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
