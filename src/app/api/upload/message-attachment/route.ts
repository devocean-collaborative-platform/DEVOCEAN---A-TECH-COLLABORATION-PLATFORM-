import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { UTApi } from 'uploadthing/server'
import { type NextRequest, NextResponse } from 'next/server'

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
    const { data: membership, error: memberError } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (memberError) {
      console.error('[upload/attachment] membership check error:', memberError)
      return NextResponse.json(
        { error: 'Internal Server Error', message: 'Failed to verify workspace membership' },
        { status: 500 }
      )
    }

    if (!membership) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You are not an active member of this workspace.' },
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
    // STEP 3: Upload to UploadThing
    // ═══════════════════════════════════════════════════════════════════════

    const utapi = new UTApi()
    
    // uploadFiles handles File objects directly in v7
    const response = await utapi.uploadFiles(file)

    if (response.error) {
      console.error('[upload/attachment] upload error:', response.error)
      return NextResponse.json(
        { error: 'Upload failed', message: response.error.message },
        { status: 500 }
      )
    }

    const cdnUrl = response.data.url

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

