import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import { BUCKET_NAME, PUBLIC_URL, getS3Client } from '@/utils/s3'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { v4 as uuidv4 } from 'uuid'

// Allowed MIME types per endpoint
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

// Max file sizes per endpoint (bytes)
const MAX_SIZES: Record<string, number> = {
  avatarUploader: 4 * 1024 * 1024,          // 4 MB
  imageUploader: 8 * 1024 * 1024,            // 8 MB
  opinionImageUploader: 8 * 1024 * 1024,     // 8 MB
  feedbackAttachmentUploader: 4 * 1024 * 1024, // 4 MB
  messageAttachmentUploader: 16 * 1024 * 1024, // 16 MB
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await req.formData()
    const file = formData.get('file') as File | null
    const endpoint = formData.get('endpoint') as string | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const endpointKey = endpoint ?? 'imageUploader'
    const finalContentType = file.type || 'application/octet-stream'

    // Validate content type for the endpoint
    const allowed = ALLOWED_TYPES[endpointKey] ?? ALLOWED_TYPES.imageUploader
    if (!allowed.includes(finalContentType)) {
      return NextResponse.json(
        { error: `File type "${finalContentType}" is not allowed for this uploader` },
        { status: 415 }
      )
    }

    // Validate file size
    const maxSize = MAX_SIZES[endpointKey] ?? 8 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: `File size exceeds the ${Math.round(maxSize / 1024 / 1024)} MB limit` },
        { status: 413 }
      )
    }

    const MIME_TO_EXT: Record<string, string> = {
      'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
      'image/gif': 'gif', 'application/pdf': 'pdf', 'text/plain': 'txt',
      'application/msword': 'doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx'
    }
    const ext = MIME_TO_EXT[finalContentType] ?? 'bin'
    const key = `${endpointKey}/${userId}/${uuidv4()}.${ext}`

    console.log(`[/api/upload/direct] Uploading directly to R2: ${key}, type: ${finalContentType}, size: ${file.size}`)

    const buffer = Buffer.from(await file.arrayBuffer())

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      ContentType: finalContentType,
      Body: buffer,
    })

    const s3 = getS3Client()
    await s3.send(command)

    const publicUrl = `${PUBLIC_URL}/${key}`

    return NextResponse.json({ url: publicUrl, key })
  } catch (err: any) {
    console.error('[/api/upload/direct] Error:', err?.message ?? err)
    return NextResponse.json(
      { error: err?.message ?? 'Internal server error' },
      { status: 500 }
    )
  }
}
