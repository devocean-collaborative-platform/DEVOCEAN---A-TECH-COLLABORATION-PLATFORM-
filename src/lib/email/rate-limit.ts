import { redis } from '@/lib/redis'

/**
 * Returns true if the email should be sent (rate limit not exceeded).
 * Uses Redis NX (set if not exists) with an expiry window as a simple token.
 *
 * @param userId       - The recipient user's Supabase UUID
 * @param eventType    - A string key identifying the notification event (e.g. 'dm', 'new_post')
 * @param cooldownMinutes - How many minutes to suppress repeated emails for the same event+user
 */
export async function shouldSendEmailNotification(
  userId: string,
  eventType: string,
  cooldownMinutes = 15
): Promise<boolean> {
  if (!redis) {
    // If Redis is not available, allow the email (fail open so no notifications are lost)
    return true
  }

  const key = 'email_cooldown:' + eventType + ':' + userId

  // NX = Only set if the key does NOT exist. EX = expire after N seconds.
  const setResult = await redis.set(key, '1', { nx: true, ex: cooldownMinutes * 60 })

  // If "OK" is returned, we just set the key — meaning no cooldown was active → send the email.
  // If null is returned, the key already existed — cooldown is still active → skip.
  return setResult === 'OK'
}
