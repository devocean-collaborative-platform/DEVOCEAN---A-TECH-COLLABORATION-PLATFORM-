// ─────────────────────────────────────────────────────────────────────────────
// lib/encryption/crypto.ts
//
// AES-256-GCM encrypt / decrypt for DEVOCEAN team chat messages.
//
// Wire format:  Base64( IV[12 bytes] || Ciphertext[N bytes] || AuthTag[16 bytes] )
//
// Note: Web Crypto's AES-GCM encrypt output already includes the 16-byte
// authentication tag appended to the ciphertext, so we only need to
// prepend the 12-byte IV ourselves.
//
// Encrypt:
//   1. Generate 12-byte IV via crypto.getRandomValues
//   2. TextEncoder().encode(plaintext)
//   3. crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded)
//   4. Concatenate IV + ciphertext → single Uint8Array
//   5. Base64-encode the combined buffer
//
// Decrypt:
//   1. Base64-decode → Uint8Array
//   2. Split: bytes[0..11] = IV, bytes[12..] = ciphertext + auth tag
//   3. crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext)
//   4. TextDecoder().decode(plaintext)
//   Return null on ANY failure — never throw to the caller
// ─────────────────────────────────────────────────────────────────────────────

const IV_LENGTH_BYTES = 12 // 96 bits — the NIST-recommended IV length for AES-GCM
const ALGORITHM = 'AES-GCM' as const

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Encode a Uint8Array to a standard Base64 string.
 * Works in both browser (btoa) and Edge Runtime (Buffer).
 */
function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64')
  }
  // Browser path
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * Decode a standard Base64 string to a Uint8Array.
 * Works in both browser (atob) and Edge Runtime (Buffer).
 */
function fromBase64(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'))
  }
  // Browser path
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

// ─── Encrypt ──────────────────────────────────────────────────────────────────

/**
 * Encrypt a plaintext string with AES-256-GCM.
 *
 * @param plaintext - The UTF-8 string to encrypt.
 * @param key       - A 256-bit CryptoKey for AES-GCM (from deriveTeamKey).
 * @returns A Base64-encoded string containing IV + ciphertext + auth tag.
 */
export async function encryptMessage(
  plaintext: string,
  key: CryptoKey,
): Promise<string> {
  // 1. Generate a fresh 12-byte IV for every message.
  //    NEVER reuse an IV with the same key — AES-GCM breaks catastrophically.
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH_BYTES))

  // 2. Encode plaintext to bytes
  const encoded = new TextEncoder().encode(plaintext)

  // 3. Encrypt — output is ciphertext + 16-byte GCM auth tag
  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    encoded,
  )

  // 4. Concatenate IV + ciphertext into a single buffer
  //    Layout: [ IV (12) | ciphertext + tag (N + 16) ]
  const ciphertextBytes = new Uint8Array(ciphertextBuffer)
  const combined = new Uint8Array(IV_LENGTH_BYTES + ciphertextBytes.length)
  combined.set(iv, 0)
  combined.set(ciphertextBytes, IV_LENGTH_BYTES)

  // 5. Base64 encode the combined buffer
  return toBase64(combined)
}

// ─── Decrypt ──────────────────────────────────────────────────────────────────

/**
 * Decrypt a Base64-encoded AES-256-GCM message.
 *
 * @param base64 - The Base64 string from encryptMessage().
 * @param key    - The same CryptoKey used to encrypt.
 * @returns The original plaintext string, or null if decryption fails for
 *          any reason (wrong key, tampered data, corrupt encoding, etc.).
 *          This function NEVER throws.
 */
export async function decryptMessage(
  base64: string,
  key: CryptoKey,
): Promise<string | null> {
  try {
    // 1. Decode Base64 → combined byte array
    const combined = fromBase64(base64)

    // Sanity check: must have at least IV + 1 byte of ciphertext + 16 byte tag
    if (combined.length < IV_LENGTH_BYTES + 17) {
      return null
    }

    // 2. Split IV and ciphertext+tag
    const iv = combined.slice(0, IV_LENGTH_BYTES)
    const ciphertextWithTag = combined.slice(IV_LENGTH_BYTES)

    // 3. Decrypt — Web Crypto verifies the GCM auth tag automatically.
    //    If the tag doesn't match, this throws (which we catch → null).
    const plaintextBuffer = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv },
      key,
      ciphertextWithTag,
    )

    // 4. Decode bytes → string
    return new TextDecoder().decode(plaintextBuffer)
  } catch {
    // Any failure — bad base64, wrong key, tampered ciphertext, etc.
    // Return null, never expose the error to callers.
    return null
  }
}

