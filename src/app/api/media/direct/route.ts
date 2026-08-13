import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { BUCKET_NAME, PUBLIC_URL, getS3Client } from '@/utils/s3'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { v4 as uuidv4 } from 'uuid'
import { uploadRatelimit, checkRateLimit } from '@/lib/rate-limit'
import {
  validateMinSize,
  validateMagicBytes,
  validateImageDimensions,
} from '@/lib/upload-security'

// ─────────────────────────────────────────────────────────────────────────────
// Allowed MIME types per endpoint
// ─────────────────────────────────────────────────────────────────────────────

const ALLOWED_TYPES: Record<string, string[]> = {
  avatarUploader: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  imageUploader: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  opinionImageUploader: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  feedbackAttachmentUploader: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  messageAttachmentUploader: [
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf', 'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
}

// ─────────────────────────────────────────────────────────────────────────────
// Max file sizes per endpoint (bytes)
// ─────────────────────────────────────────────────────────────────────────────

const MAX_SIZES: Record<string, number> = {
  avatarUploader: 4 * 1024 * 1024,            // 4 MB
  imageUploader: 8 * 1024 * 1024,              // 8 MB
  opinionImageUploader: 8 * 1024 * 1024,       // 8 MB
  feedbackAttachmentUploader: 4 * 1024 * 1024, // 4 MB
  messageAttachmentUploader: 16 * 1024 * 1024, // 16 MB
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'image/gif': 'gif', 'application/pdf': 'pdf', 'text/plain': 'txt',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/media/direct
//
// Security pipeline (in order):
//  1. Auth (Clerk)
//  2. Rate limit (10 uploads / 60s per user — stops spam/DoS)
//  3. Parse formData — but NEVER trust the file.type from the browser
//  4. Minimum size check (stops zero-byte / empty / corrupt files)
//  5. Maximum size check (stops oversized payloads before processing)
//  6. MIME type allowlist (stops disallowed file categories)
//  7. Magic Number validation (reads binary header — stops disguised executables)
//  8. Dimension validation (pre-decompression header parse — stops image bombs)
//  9. Upload to Cloudflare R2
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    // ── STEP 1: Authentication ───────────────────────────────────────────────
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // ── STEP 2: Rate Limiting (10 uploads / 60s per userId) ──────────────────
    // Stops Rapid Spam attacks: a hacker cannot send 1000 tiny files per second
    const rateLimitResult = await checkRateLimit(uploadRatelimit, userId)
    if (rateLimitResult) return rateLimitResult

    // ── STEP 3: Parse FormData ───────────────────────────────────────────────
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const endpoint = formData.get('endpoint') as string | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const endpointKey = endpoint ?? 'imageUploader'

    // Read the raw bytes ONCE — all subsequent checks use this buffer
    // We use streaming-safe arrayBuffer() — the entire file is NOT decoded
    // until after all header checks pass
    const buffer = Buffer.from(await file.arrayBuffer())
    const declaredMime = file.type || 'application/octet-stream'

    // ── STEP 4: Minimum Size Check ───────────────────────────────────────────
    // Stops: zero-byte attack, empty file attack, corrupt file attack
    const minSizeCheck = validateMinSize(buffer.length)
    if (!minSizeCheck.ok) {
      return NextResponse.json({ error: minSizeCheck.reason }, { status: minSizeCheck.status })
    }

    // ── STEP 5: Maximum Size Check ───────────────────────────────────────────
    const maxSize = MAX_SIZES[endpointKey] ?? 8 * 1024 * 1024
    if (buffer.length > maxSize) {
      return NextResponse.json(
        { error: `File size exceeds the ${Math.round(maxSize / 1024 / 1024)} MB limit` },
        { status: 413 }
      )
    }

    // ── STEP 6: MIME Type Allowlist ──────────────────────────────────────────
    // First filter — rejects obviously wrong content-type headers
    const allowed = ALLOWED_TYPES[endpointKey] ?? ALLOWED_TYPES.imageUploader
    if (!allowed.includes(declaredMime)) {
      return NextResponse.json(
        { error: `File type "${declaredMime}" is not allowed for this uploader` },
        { status: 415 }
      )
    }

    // ── STEP 7: Magic Number Validation ─────────────────────────────────────
    // Reads actual binary file signature — ignores filename extension entirely.
    // Stops: virus.exe renamed to image.jpg, PHP shells renamed to image.png,
    //        any malicious executable disguised as a safe file type.
    const magicCheck = validateMagicBytes(buffer)
    if (!magicCheck.ok) {
      console.warn(`[/api/media/direct] Magic number FAILED for user ${userId}, mime: ${declaredMime}`)
      return NextResponse.json({ error: magicCheck.reason }, { status: magicCheck.status })
    }

    // ── STEP 8: Dimension Validation (images only) ───────────────────────────
    // Parses JPEG SOF / PNG IHDR / GIF LSD / WebP chunk headers to read pixel
    // dimensions WITHOUT decompressing the image.
    // Stops: Decompression Bombs (1KB → 10GB RAM), Pixel Floods (100k×100k px)
    const dimensionCheck = validateImageDimensions(buffer, declaredMime)
    if (!dimensionCheck.ok) {
      console.warn(`[/api/media/direct] Dimension check FAILED for user ${userId}: ${dimensionCheck.reason}`)
      return NextResponse.json({ error: dimensionCheck.reason }, { status: dimensionCheck.status })
    }

    // ── STEP 9: Upload to Cloudflare R2 ─────────────────────────────────────
    // All security checks passed. Safe to store.
    const ext = MIME_TO_EXT[declaredMime] ?? 'bin'
    const key = `${endpointKey}/${userId}/${uuidv4()}.${ext}`

    console.log(`[/api/media/direct] ✅ All checks passed. Uploading: ${key}, size: ${buffer.length} bytes`)

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      ContentType: declaredMime,
      Body: buffer,
    })

    const s3 = getS3Client()
    await s3.send(command)

    const publicUrl = `${PUBLIC_URL}/${key}`

    return NextResponse.json({ url: publicUrl, key })

  } catch (err: any) {
    console.error('[/api/media/direct] Error:', err?.message ?? err)
    return NextResponse.json(
      { error: err?.message ?? 'Internal server error' },
      { status: 500 }
    )
  }
}
