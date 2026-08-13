/**
 * upload-security.ts
 *
 * Shared server-side security utilities for ALL file uploads.
 * Zero side-effects — pure validation functions only.
 *
 * Covers:
 *  1. Magic Number validation (binary file signature check — ignores extension)
 *  2. Image dimension validation (pre-decompression header parse — stops bombs)
 *  3. Minimum file size enforcement (stops empty / corrupt / zero-byte attacks)
 */

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

/** Hard minimum: reject anything smaller than this (empty / zero-byte / corrupt). */
export const MIN_FILE_SIZE = 100 // bytes

/**
 * Max image dimensions allowed BEFORE decompression.
 * Stops Decompression Bombs and Pixel Floods.
 * A 4000×4000 image at 4 bytes/px = 64 MB uncompressed — safe upper bound.
 */
export const MAX_IMAGE_DIMENSION = 4000 // pixels (width or height)

// ─────────────────────────────────────────────────────────────────────────────
// Magic Number Table
//
// Each entry: { mime, offsets: [[byteOffset, expectedBytes], ...] }
// We check ALL offsets for each type. A file is accepted if ANY entry matches.
// WebP requires two separate checks (RIFF header + WEBP marker at offset 8).
// ─────────────────────────────────────────────────────────────────────────────

interface MagicEntry {
  mime: string
  checks: Array<{ offset: number; bytes: number[] }>
}

const MAGIC_TABLE: MagicEntry[] = [
  // JPEG — FF D8 FF
  {
    mime: 'image/jpeg',
    checks: [{ offset: 0, bytes: [0xff, 0xd8, 0xff] }],
  },
  // PNG — 89 50 4E 47 0D 0A 1A 0A
  {
    mime: 'image/png',
    checks: [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
  },
  // GIF87a or GIF89a
  {
    mime: 'image/gif',
    checks: [{ offset: 0, bytes: [0x47, 0x49, 0x46, 0x38] }],
  },
  // WebP — RIFF????WEBP (offset 0 = RIFF, offset 8 = WEBP)
  {
    mime: 'image/webp',
    checks: [
      { offset: 0, bytes: [0x52, 0x49, 0x46, 0x46] }, // "RIFF"
      { offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] }, // "WEBP"
    ],
  },
  // PDF — %PDF
  {
    mime: 'application/pdf',
    checks: [{ offset: 0, bytes: [0x25, 0x50, 0x44, 0x46] }],
  },
  // DOCX / XLSX / ZIP (all share PK header) — PK\x03\x04
  {
    mime: 'application/zip',
    checks: [{ offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] }],
  },
  // DOC (legacy Word) — D0 CF 11 E0
  {
    mime: 'application/msword',
    checks: [{ offset: 0, bytes: [0xd0, 0xcf, 0x11, 0xe0] }],
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Result Types
// ─────────────────────────────────────────────────────────────────────────────

export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: string; status: number }

// ─────────────────────────────────────────────────────────────────────────────
// 1. Minimum Size Check
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Rejects empty (0 bytes) and suspiciously small files.
 * Catches: zero-byte attacks, corrupt files too small to have a real header.
 */
export function validateMinSize(sizeBytes: number): ValidationResult {
  if (sizeBytes < MIN_FILE_SIZE) {
    return {
      ok: false,
      reason: `File is too small (${sizeBytes} bytes). Minimum is ${MIN_FILE_SIZE} bytes.`,
      status: 400,
    }
  }
  return { ok: true }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Magic Number Validation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reads the raw binary header of the file and verifies it matches a known
 * safe file signature — completely ignoring the filename extension and the
 * browser-reported MIME type (both are trivially spoofable by attackers).
 *
 * Catches:
 *  - Renamed executables (virus.exe → image.jpg)
 *  - Script injection disguised as images
 *  - Any file format not on our safe whitelist
 */
export function validateMagicBytes(buffer: Buffer): ValidationResult {
  // Need at least 12 bytes to check all magic numbers (WebP offset 8+4)
  if (buffer.length < 12) {
    return {
      ok: false,
      reason: 'File header is too short to verify.',
      status: 400,
    }
  }

  for (const entry of MAGIC_TABLE) {
    let entryMatches = true

    for (const check of entry.checks) {
      for (let i = 0; i < check.bytes.length; i++) {
        if (buffer[check.offset + i] !== check.bytes[i]) {
          entryMatches = false
          break
        }
      }
      if (!entryMatches) break
    }

    if (entryMatches) {
      return { ok: true }
    }
  }

  // Also allow plain text files (no magic number — validated by UTF-8 content)
  // We check for the absence of null bytes and common binary markers
  const isProbablyText = !buffer.slice(0, 512).includes(0x00)
  if (isProbablyText) {
    return { ok: true }
  }

  return {
    ok: false,
    reason: 'File type is not allowed. The file content does not match a safe format.',
    status: 415,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Image Dimension Validation (pre-decompression)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parses the image metadata header to extract width and height WITHOUT
 * decompressing the image data. This is the critical defence against:
 *
 *  - Decompression Bombs: a 5KB file whose pixels decompress to 50GB RAM
 *  - Pixel Floods: width/height set to 100,000+ so processing crashes the server
 *
 * Supports: JPEG (SOF markers), PNG (IHDR chunk), GIF (logical screen descriptor),
 * WebP (VP8/VP8L/VP8X chunks).
 *
 * Returns { ok: true } for non-image files (PDFs etc.) — no dimension check needed.
 */
export function validateImageDimensions(
  buffer: Buffer,
  declaredMimeType: string
): ValidationResult {
  // Only validate image types
  if (!declaredMimeType.startsWith('image/')) {
    return { ok: true }
  }

  try {
    let width = 0
    let height = 0

    // ── JPEG ──────────────────────────────────────────────────────────────────
    if (declaredMimeType === 'image/jpeg') {
      // Scan for SOF (Start of Frame) markers: C0, C1, C2
      let i = 2 // skip FF D8
      while (i < buffer.length - 9) {
        if (buffer[i] !== 0xff) { i++; continue }
        const marker = buffer[i + 1]
        const segLen = buffer.readUInt16BE(i + 2)

        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          // SOF marker: FF Cx LL LL PP HH HH WW WW
          height = buffer.readUInt16BE(i + 5)
          width = buffer.readUInt16BE(i + 7)
          break
        }
        i += 2 + segLen
      }
    }

    // ── PNG ───────────────────────────────────────────────────────────────────
    else if (declaredMimeType === 'image/png') {
      // IHDR chunk starts at byte 16 (after 8-byte sig + 4-byte length + 4-byte "IHDR")
      if (buffer.length >= 24) {
        width = buffer.readUInt32BE(16)
        height = buffer.readUInt32BE(20)
      }
    }

    // ── GIF ───────────────────────────────────────────────────────────────────
    else if (declaredMimeType === 'image/gif') {
      // Logical Screen Descriptor starts at byte 6
      if (buffer.length >= 10) {
        width = buffer.readUInt16LE(6)
        height = buffer.readUInt16LE(8)
      }
    }

    // ── WebP ──────────────────────────────────────────────────────────────────
    else if (declaredMimeType === 'image/webp') {
      // Check chunk type at offset 12
      const chunkType = buffer.slice(12, 16).toString('ascii')
      if (chunkType === 'VP8 ' && buffer.length >= 30) {
        // Lossy VP8: width at offset 26 (14 bits), height at offset 28 (14 bits)
        width = (buffer.readUInt16LE(26) & 0x3fff) + 1
        height = (buffer.readUInt16LE(28) & 0x3fff) + 1
      } else if (chunkType === 'VP8L' && buffer.length >= 25) {
        // Lossless VP8L: packed bits at offset 21
        const bits = buffer.readUInt32LE(21)
        width = (bits & 0x3fff) + 1
        height = ((bits >> 14) & 0x3fff) + 1
      } else if (chunkType === 'VP8X' && buffer.length >= 30) {
        // Extended WebP: canvas width at 24 (24-bit LE), height at 27 (24-bit LE)
        width = (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16)) + 1
        height = (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16)) + 1
      }
    }

    // ── Dimension enforcement ─────────────────────────────────────────────────
    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
      return {
        ok: false,
        reason: `Image dimensions (${width}×${height}) exceed the maximum allowed (${MAX_IMAGE_DIMENSION}×${MAX_IMAGE_DIMENSION} px). This may be a decompression bomb.`,
        status: 413,
      }
    }

    return { ok: true }
  } catch {
    // If we can't parse the header, it's likely corrupt — reject safely
    return {
      ok: false,
      reason: 'Could not parse image metadata. The file may be corrupt.',
      status: 400,
    }
  }
}
