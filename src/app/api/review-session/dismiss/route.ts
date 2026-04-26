import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const DismissSchema = z.object({
  session_record_id: z.string().uuid('Invalid session record ID'),
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/review-session/dismiss
// Called when the user clicks "Skip for now" or closes (X) the popup.
// Marks the session as dismissed so it won't appear again for this 24h cycle.
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = DismissSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      )
    }

    const { session_record_id } = parsed.data
    const supabase: any = await createAdminClient()

    // Resolve Supabase user
    const { data: userRow, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (userError || !userRow) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Mark as dismissed — no expiry check needed, just verify ownership
    const { error: updateError } = await supabase
      .from('user_review_sessions')
      .update({
        popup_dismissed: true,
        dismissed_at: new Date().toISOString(),
      })
      .eq('id', session_record_id)
      .eq('user_id', userRow.id) // security: ensure user owns this record

    if (updateError) {
      console.error('[review-session/dismiss] Update error:', updateError)
      return NextResponse.json({ error: 'Failed to dismiss session' }, { status: 500 })
    }

    return NextResponse.json({ success: true }, { status: 200 })

  } catch (err) {
    console.error('[review-session/dismiss] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

