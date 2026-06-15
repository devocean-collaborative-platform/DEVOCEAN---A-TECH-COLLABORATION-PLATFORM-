// ─────────────────────────────────────────────────────────────────────────────
// lib/encryption/keyDerive.ts
//
// Derives a deterministic AES-256-GCM key from a workspace ID using PBKDF2.
//
// PBKDF2 Parameters:
//   Hash:       SHA-256
//   Iterations: 100,000 (OWASP 2023 minimum recommendation)
//   Salt:       UTF-8 encoding of NEXT_PUBLIC_ENCRYPTION_SALT env var
//   Input:      UTF-8 encoding of workspaceId
//   Output:     256-bit CryptoKey usable for AES-GCM encrypt/decrypt
//
// Security note: This is a symmetric key scheme where EVERY member of a
// workspace derives the SAME key from the workspace ID. The salt is a
// shared application secret that prevents rainbow-table attacks across
// different DEVOCEAN deployments. The workspace ID itself acts as the
// password material — it's a UUID, so it has ~122 bits of entropy.
//
// For a production zero-knowledge E2EE system, you'd use asymmetric key
// exchange (X25519 + HKDF) instead. This PBKDF2 approach is a pragmatic
// middle ground that encrypts data at rest without requiring a key server.
// ─────────────────────────────────────────────────────────────────────────────

const PBKDF2_ITERATIONS = 100_000
const KEY_LENGTH_BITS = 256

/**
 * Derive a deterministic AES-256-GCM CryptoKey for a workspace.
 *
 * Given the same workspaceId and the same ENCRYPTION_SALT, this always
 * produces the identical key — which is what allows all workspace members
 * to encrypt and decrypt each other's messages.
 *
 * @param workspaceId - The workspace UUID. Acts as the PBKDF2 input key material.
 * @returns A CryptoKey suitable for AES-GCM encrypt/decrypt operations.
 * @throws If the ENCRYPTION_SALT env var is missing.
 */
export async function deriveTeamKey(workspaceId: string, providedSalt?: string): Promise<CryptoKey> {
  // ── 1. Read the salt ───────────────────────────────────────────────
  // If we're on the server, we can read directly from env.
  // If we're on the client, the caller MUST provide the salt (fetched securely via Server Action).
  const isServer = typeof window === 'undefined'
  const saltString = providedSalt || (isServer ? (process.env.ENCRYPTION_SALT || process.env.NEXT_PUBLIC_ENCRYPTION_SALT) : null)
  
  if (!saltString) {
    throw new Error(
      '[deriveTeamKey] Missing ENCRYPTION_SALT. If calling from the client, you must provide it securely via Server Action.',
    )
  }

  const encoder = new TextEncoder()
  const cleanSaltString = saltString.replace(/\\r|\\n|\r|\n/g, '').trim()
  const salt = encoder.encode(cleanSaltString)
  const inputKeyMaterial = encoder.encode(workspaceId)

  // ── 2. Import the workspace ID as raw PBKDF2 key material ───────────────────
  //    importKey("raw") wraps the bytes into a CryptoKey that PBKDF2 can use
  //    as its input. The key is not directly usable for encryption — it's
  //    only usable for derivation (hence ["deriveKey"] as the usage).
  const baseKey = await crypto.subtle.importKey(
    'raw',
    inputKeyMaterial,
    { name: 'PBKDF2' },
    false, // not extractable
    ['deriveKey'],
  )

  // ── 3. Derive the final AES-256-GCM key ────────────────────────────────────
  //    PBKDF2 stretches the workspace ID into a 256-bit key using SHA-256
  //    over 100,000 iterations with the salt — making brute-force infeasible.
  const derivedKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: KEY_LENGTH_BITS,
    },
    false, // not extractable — the key never leaves Web Crypto
    ['encrypt', 'decrypt'],
  )

  return derivedKey
}

