import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// Validation schema
// ─────────────────────────────────────────────────────────────────────────────

const ReviewSubmitSchema = z.object({
  session_record_id: z.string().uuid('Invalid session record ID'),
  review_text: z
    .string()
    .min(10, 'Review must be at least 10 characters')
    .max(500, 'Review must be at most 500 characters'),
  feedback_text: z.string().max(1000, 'Feedback must be at most 1000 characters').optional(),
  rating: z
    .number()
    .int('Rating must be a whole number')
    .min(1, 'Rating must be at least 1')
    .max(5, 'Rating must be at most 5'),
})

type ReviewSubmitInput = z.infer<typeof ReviewSubmitSchema>

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/review-session/submit
// Submits a platform review for the currently authenticated user.
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: Request): Promise<NextResponse> {
  try {
    // ── STEP 1: Auth ──────────────────────────────────────────────────────────
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // ── STEP 2: Validate request body ────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = ReviewSubmitSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      )
    }

    const data: ReviewSubmitInput = parsed.data
    const supabase: any = await createAdminClient()

    // ── STEP 3: Resolve Supabase user from Clerk ID ───────────────────────────
    const { data: userRow, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single()

    if (userError || !userRow) {
      console.error('[review-session/submit] User not found for clerk_id:', userId, userError)
      return NextResponse.json({ error: 'User not found in our records. Please refresh and try again.' }, { status: 404 })
    }

    const supabaseUserId: string = userRow.id

    // ── STEP 4: Verify the session record belongs to this user ─────────────
    // NOTE: We deliberately do NOT check expires_at here.
    // The check API handles session lifecycles. The submit API only needs
    // to verify ownership to prevent cross-user tampering.
    const { data: sessionRecord, error: sessionError } = await supabase
      .from('user_review_sessions')
      .select('id, user_id, review_submitted, popup_dismissed')
      .eq('id', data.session_record_id)
      .eq('user_id', supabaseUserId)
      .maybeSingle()

    if (sessionError) {
      console.error('[review-session/submit] Session lookup error:', sessionError)
      return NextResponse.json({ error: 'Internal server error during session lookup.' }, { status: 500 })
    }

    if (!sessionRecord) {
      // Session record not found or doesn't belong to this user.
      // This can happen if the user is on a very old session page that was already cleared.
      // In this case, we allow the submission to continue WITHOUT a session record,
      // as long as they haven't reviewed today. The review itself is the source of truth.
      console.warn('[review-session/submit] Session record not found for user:', supabaseUserId, 'session_id:', data.session_record_id, '— allowing submission without session guard.')
    } else {
      // ── STEP 5: Prevent duplicate submission within same session ──────────
      if (sessionRecord.review_submitted) {
        return NextResponse.json(
          { error: 'You have already submitted a review for this session.' },
          { status: 409 }
        )
      }
    }

    // ── STEP 6: Enforce one review per user per day ───────────────────────────
    const today = new Date().toISOString().slice(0, 10) // 'YYYY-MM-DD'

    const { data: existingToday, error: dailyCheckError } = await supabase
      .from('platform_reviews')
      .select('id')
      .eq('user_id', supabaseUserId)
      .eq('review_date', today)
      .maybeSingle()

    if (dailyCheckError) {
      console.error('[review-session/submit] Daily limit check error:', dailyCheckError)
      // Non-fatal: proceed with submission
    }

    if (existingToday) {
      return NextResponse.json(
        { error: 'You have already reviewed today. Come back tomorrow!' },
        { status: 429 }
      )
    }

    // ── STEP 7: Insert the review ─────────────────────────────────────────────
    // IMPORTANT: Only set session_id if the session record was confirmed to exist
    // in the DB. Passing a stale/non-existent ID would violate the FK constraint.
    const { data: newReview, error: insertError } = await supabase
      .from('platform_reviews')
      .insert({
        user_id: supabaseUserId,
        review_text: data.review_text,
        feedback_text: data.feedback_text ?? null,
        rating: data.rating,
        status: 'pending',
        // Only attach session_id if we confirmed it exists in the DB
        session_id: sessionRecord ? data.session_record_id : null,
        platform_version: 'v1.0',
        review_date: today,
        is_featured: false,
      })
      .select('id')
      .single()

    if (insertError || !newReview) {
      // Log ALL error details so we can always diagnose root cause
      console.error('[review-session/submit] INSERT FAILED:', {
        code: insertError?.code,
        message: insertError?.message,
        details: insertError?.details,
        hint: insertError?.hint,
        user: supabaseUserId,
        session_id: sessionRecord ? data.session_record_id : null,
        review_date: today,
      })

      // Handle the unique constraint violation (one per day) as a fallback
      if (insertError?.code === '23505') {
        return NextResponse.json(
          { error: 'You have already reviewed today. Come back tomorrow!' },
          { status: 429 }
        )
      }

      return NextResponse.json(
        { 
          error: 'We could not save your review. Please try again.',
          details: insertError?.message ?? 'Unknown DB insert error',
        },
        { status: 500 }
      )
    }

    // ── STEP 8: Mark session as review_submitted (best effort) ───────────────
    if (sessionRecord) {
      const { error: updateSessionError } = await supabase
        .from('user_review_sessions')
        .update({
          review_submitted: true,
          review_id: newReview.id,
        })
        .eq('id', data.session_record_id)

      if (updateSessionError) {
        // Non-fatal: the review is already saved. Log and continue.
        console.error(
          '[review-session/submit] Failed to update session record (non-fatal):',
          updateSessionError
        )
      }
    }

    // ── Return success ────────────────────────────────────────────────────────
    return NextResponse.json(
      { success: true, review_id: newReview.id },
      { status: 200 }
    )

  } catch (err) {
    console.error('[review-session/submit] Unexpected error:', err)
    return NextResponse.json({ error: 'An unexpected error occurred. Please try again.' }, { status: 500 })
  }
}

