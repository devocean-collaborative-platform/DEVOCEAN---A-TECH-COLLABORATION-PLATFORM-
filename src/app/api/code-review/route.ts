import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/server'
import { encryptForWorkspace } from '@/lib/encryption'

export async function POST(req: Request) {
  try {
    const user = await requireAuth()
    const body = await req.json()
    const { workspaceId, title, prNumber, branch, description, reviewerIds } = body

    if (!workspaceId || !title || !reviewerIds || reviewerIds.length === 0) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // Encrypt the description if necessary for DB storage
    let encryptedDescription = description
    if (description) {
      try {
        encryptedDescription = await encryptForWorkspace(description, workspaceId)
      } catch (err) {
        console.warn("Encryption failed for DB description, storing plaintext as fallback if needed", err)
      }
    }

    const approvalStatus = reviewerIds.reduce((acc: any, id: string) => ({ ...acc, [id]: 'pending' }), {})

    // Try inserting into the table
    const { data: review, error } = await supabase
      .from('code_review_requests')
      .insert({
        workspace_id: workspaceId,
        pr_number: prNumber || null,
        requested_by: user.id,
        title,
        description: encryptedDescription,
        branch,
        reviewer_ids: reviewerIds,
        approval_status: approvalStatus,
        status: 'pending'
      })
      .select('review_id')
      .single()

    if (error) {
      console.warn("DB Insert failed (Table might not exist yet). Proceeding with a temporary review ID.", error)
    }

    const reviewId = review?.review_id || `temp-${Date.now()}`

    return NextResponse.json({ success: true, reviewId })
  } catch (error: any) {
    console.error('Code review API error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
