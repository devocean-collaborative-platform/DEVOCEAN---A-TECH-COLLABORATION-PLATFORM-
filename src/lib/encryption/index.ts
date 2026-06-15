// ─────────────────────────────────────────────────────────────────────────────
// lib/encryption/index.ts
//
// Public API for DEVOCEAN's AES-256-GCM encryption system.
//
// This barrel re-exports the three modules and provides two high-level
// convenience functions (encryptForWorkspace / decryptForWorkspace) that
// handle key derivation, caching, and encrypt/decrypt in one call.
// ─────────────────────────────────────────────────────────────────────────────

// Re-export primitives

export { deriveTeamKey } from './keyDerive'
export { getKey, setKey, hasKey, removeKey, clearAll, cacheSize } from './keyCache'

import { encryptMessage, decryptMessage } from './crypto'
import { deriveTeamKey } from './keyDerive'
import { getKey, setKey } from './keyCache'
export { encryptMessage, decryptMessage } from './crypto'
// ─── High-Level API ───────────────────────────────────────────────────────────

/**
 * Resolve (or derive + cache) the CryptoKey for a workspace.
 */
async function resolveKey(workspaceId: string, providedSalt?: string): Promise<CryptoKey> {
  const cached = getKey(workspaceId)
  if (cached) return cached

  const key = await deriveTeamKey(workspaceId, providedSalt)
  setKey(workspaceId, key)
  return key
}

/**
 * Encrypt a plaintext message for a workspace.
 *
 * Handles key derivation and caching automatically.
 *
 * @param plaintext   - The UTF-8 message to encrypt.
 * @param workspaceId - The workspace UUID for key derivation.
 * @returns A Base64 string ready to store in the `messages.content` column.
 *
 * @example
 * ```ts
 * const encrypted = await encryptForWorkspace('Hello team!', workspace.id)
 * await supabase.from('messages').insert({ content: encrypted, is_encrypted: true })
 * ```
 */
export async function encryptForWorkspace(
  plaintext: string,
  workspaceId: string,
  providedSalt?: string
): Promise<string> {
  const key = await resolveKey(workspaceId, providedSalt)
  return encryptMessage(plaintext, key)
}

/**
 * Decrypt a Base64-encoded message from a workspace.
 *
 * Handles key derivation and caching automatically.
 * Returns null if decryption fails for any reason — never throws.
 *
 * @param base64      - The encrypted Base64 string from the database.
 * @param workspaceId - The workspace UUID for key derivation.
 * @returns The original plaintext, or null on failure.
 *
 * @example
 * ```ts
 * const plaintext = await decryptForWorkspace(message.content, workspace.id)
 * if (plaintext === null) {
 *   // show "[Unable to decrypt]" in the chat UI
 * }
 * ```
 */
export async function decryptForWorkspace(
  base64: string,
  workspaceId: string,
  providedSalt?: string
): Promise<string | null> {
  try {
    const key = await resolveKey(workspaceId, providedSalt)
    return decryptMessage(base64, key)
  } catch {
    // Key derivation failure (missing env var, etc.)
    return null
  }
}

