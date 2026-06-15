import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { type NextRequest, NextResponse } from 'next/server'
import { s3, BUCKET_NAME, PUBLIC_URL } from '@/utils/s3'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { v4 as uuidv4 } from 'uuid'

// ─────────────────────────────────────────────────────────────────────────────
// Configuration & Constants
// ─────────────────────────────────────────────────────────────────────────────

const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10MB
const MAX_FILE_SIZE = 25 * 1024 * 1024  // 25MB

const ALLOWED_IMAGES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const ALLOWED_FILES = [
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/javascript',
  'text/typescript',
  'application/json',
  'text/markdown',
]

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/upload/message-attachment
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: Authentication & Workspace Membership Verification
    // ═══════════════════════════════════════════════════════════════════════

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const formData = await request.formData()
    const workspaceId = formData.get('workspace_id') as string
    const file = formData.get('file') as File | null

    if (!workspaceId) {
      return NextResponse.json(
        { error: 'Bad request', message: 'workspace_id is required' },
        { status: 400 }
      )
    }

    if (!file) {
      return NextResponse.json(
        { error: 'Bad request', message: 'No file provided' },
        { status: 400 }
      )
    }

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return NextResponse.json(
        { error: 'User not found', message: 'Your profile could not be resolved.' },
        { status: 404 }
      )
    }

    const supabase = await createClient()

    // Verify active membership
    const adminClient = await createAdminClient()
    
    // 1. GOD MODE: Check if the user is the explicit creator/owner in the workspaces table.
    const { data: wsData } = await adminClient
      .from('workspaces')
      .select('created_by')
      .eq('id', workspaceId)
      .maybeSingle()

    let isAuthorized = wsData?.created_by === supabaseUserId

    // 2. Standard membership check if not the creator
    if (!isAuthorized) {
      const { data: membership, error: memberError } = await adminClient
        .from('workspace_members')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('user_id', supabaseUserId)
        .in('status', ['active', 'joined'])
        .maybeSingle()

      if (memberError) {
        console.error('[upload/attachment] membership check error:', memberError)
        return NextResponse.json(
          { error: 'Internal Server Error', message: 'Failed to verify workspace membership' },
          { status: 500 }
        )
      }
      
      if (membership) {
        isAuthorized = true
      }
    }

    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You are not an active member of this workspace.' },
        { status: 403 }
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1.5: Enforce 5GB Workspace Storage Limit
    // ═══════════════════════════════════════════════════════════════════════
    const MAX_WORKSPACE_STORAGE = 5 * 1024 * 1024 * 1024 // 5 GB

    const { data: usageData, error: usageError } = await adminClient
      .from('messages')
      .select('attachment_size')
      .eq('workspace_id', workspaceId)
      .not('attachment_size', 'is', null)

    if (usageError) {
      return NextResponse.json(
        { error: 'Internal Server Error', message: 'Failed to verify workspace storage limit' },
        { status: 500 }
      )
    }

    const currentStorageUsed = usageData?.reduce((acc, curr) => acc + (curr.attachment_size || 0), 0) || 0

    if (currentStorageUsed + file.size > MAX_WORKSPACE_STORAGE) {
      return NextResponse.json(
        { error: 'Storage Limit Exceeded', message: 'Workspace has reached its 5GB storage limit.' },
        { status: 403 }
      )
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: Validation of File Type and Size
    // ═══════════════════════════════════════════════════════════════════════

    let messageType: 'image' | 'file'

    if (ALLOWED_IMAGES.includes(file.type)) {
      if (file.size > MAX_IMAGE_SIZE) {
        return NextResponse.json(
          { error: 'File too large', message: 'Images must be under 10MB' },
          { status: 400 }
        )
      }
      messageType = 'image'
    } else if (ALLOWED_FILES.includes(file.type)) {
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: 'File too large', message: 'Files must be under 25MB' },
          { status: 400 }
        )
      }
      messageType = 'file'
    } else {
      // Check for common code extensions if mime type is missed by browser
      const isMarkdown = file.name.endsWith('.md')
      const isTS = file.name.endsWith('.ts') || file.name.endsWith('.tsx')
      const isJS = file.name.endsWith('.js') || file.name.endsWith('.jsx')

      if (isMarkdown || isTS || isJS) {
        if (file.size > MAX_FILE_SIZE) {
            return NextResponse.json(
              { error: 'File too large', message: 'Source files must be under 25MB' },
              { status: 400 }
            )
          }
        messageType = 'file'
      } else {
        return NextResponse.json(
          { error: 'Invalid file type', message: `File type ${file.type} is not allowed.` },
          { status: 400 }
        )
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Upload to Cloudflare R2 / S3
    // ═══════════════════════════════════════════════════════════════════════

    const buffer = Buffer.from(await file.arrayBuffer())
    const fileExtension = file.name.split('.').pop()
    const uniqueFilename = `attachments/${clerkId}/${uuidv4()}.${fileExtension}`

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: uniqueFilename,
      Body: buffer,
      ContentType: file.type,
    })

    await s3.send(command)

    const cdnUrl = `${PUBLIC_URL}/${uniqueFilename}`

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: Return Attachment Metadata
    // ═══════════════════════════════════════════════════════════════════════

    return NextResponse.json({
      attachment_url: cdnUrl,
      attachment_name: file.name,
      attachment_size: file.size,
      attachment_mime_type: file.type,
      message_type: messageType
    }, { status: 200 })

  } catch (error) {
    console.error('[upload/attachment] unexpected error:', error)
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'An unexpected error occurred' },
      { status: 500 }
    )
  }
}

