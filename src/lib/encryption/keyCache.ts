// ─────────────────────────────────────────────────────────────────────────────
// lib/encryption/keyCache.ts
//
// In-memory CryptoKey cache. PBKDF2 with 100k iterations is intentionally
// slow (~50-200ms per derivation). Caching the derived key avoids repeating
// that cost for every message encrypt/decrypt in the same workspace.
//
// The cache lives in module scope — it persists for the lifetime of the
// browser tab. Since CryptoKey objects are non-extractable, they can't be
// serialised to localStorage or IndexedDB, so an in-memory Map is the
// right storage layer.
//
// Security: keys are automatically cleared on sign-out via clearAll().
// ─────────────────────────────────────────────────────────────────────────────

/** Module-scoped key cache. Key = workspaceId, Value = derived CryptoKey. */
const cache = new Map<string, CryptoKey>()

/**
 * Retrieve a cached CryptoKey for a workspace, or undefined if not cached.
 *
 * @param workspaceId - The workspace UUID used as the cache key.
 */
export function getKey(workspaceId: string): CryptoKey | undefined {
  return cache.get(workspaceId)
}

/**
 * Store a derived CryptoKey for a workspace.
 *
 * @param workspaceId - The workspace UUID used as the cache key.
 * @param key         - The AES-256-GCM CryptoKey from deriveTeamKey().
 */
export function setKey(workspaceId: string, key: CryptoKey): void {
  cache.set(workspaceId, key)
}

/**
 * Check whether a key is already cached for a workspace.
 *
 * @param workspaceId - The workspace UUID.
 */
export function hasKey(workspaceId: string): boolean {
  return cache.has(workspaceId)
}

/**
 * Remove a single workspace key from the cache.
 * Call this when the user leaves a workspace.
 *
 * @param workspaceId - The workspace UUID to evict.
 */
export function removeKey(workspaceId: string): void {
  cache.delete(workspaceId)
}

/**
 * Clear all cached keys. Call this on sign-out to ensure no CryptoKey
 * objects survive in memory after the user's session ends.
 */
export function clearAll(): void {
  cache.clear()
}

/**
 * Return the number of currently cached keys. Useful for debugging.
 */
export function cacheSize(): number {
  return cache.size
}

