/**
 * userCache.ts
 *
 * A tiny in-memory cache for resolved user profiles.
 * Prevents redundant API calls when resolving sender info for messages sent
 * by users who have left the workspace (and therefore don't appear in the
 * active members store).
 */

interface CachedUser {
  id: string
  full_name: string
  avatar_url: string | null
  username?: string | null
}

const cache = new Map<string, CachedUser>()
const pending = new Map<string, Promise<CachedUser | null>>()

/**
 * Fetch a user's basic profile by their Supabase UUID.
 * Results are cached for the lifetime of the page to avoid duplicate fetches.
 */
export async function fetchUserById(userId: string): Promise<CachedUser | null> {
  if (cache.has(userId)) return cache.get(userId)!

  // Deduplicate in-flight requests for the same userId
  if (pending.has(userId)) return pending.get(userId)!

  const req = fetch(`/api/users/${userId}`, { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return null
      const data = await res.json()
      const user = data.user ?? data
      if (!user?.id) return null
      const result: CachedUser = {
        id: user.id,
        full_name: user.full_name || 'Former Member',
        avatar_url: user.avatar_url ?? null,
        username: user.username ?? null,
      }
      cache.set(userId, result)
      return result
    })
    .catch(() => null)
    .finally(() => pending.delete(userId))

  pending.set(userId, req)
  return req
}

/**
 * Synchronously get a cached user, or null if not yet fetched.
 */
export function getCachedUser(userId: string): CachedUser | null {
  return cache.get(userId) ?? null
}

/**
 * Seed the cache with known users (e.g. from the members store).
 * Call this during workspace hydration so we don't need to re-fetch active members.
 */
export function seedUserCache(users: CachedUser[]) {
  for (const u of users) {
    if (!cache.has(u.id)) cache.set(u.id, u)
  }
}
