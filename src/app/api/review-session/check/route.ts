import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/review-session/check
//
// Called on every main-layout mount.
// Logic (simple & bulletproof):
//   1. User must be logged in.
//   2. Look for the most recent session record for this user (by user_id only).
//   3. If no record exists → create one, show popup.
//   4. If record exists and it's NOT expired (< 24h old) and NOT dismissed/submitted → show popup.
//   5. If record is expired (>= 24h old) → delete it, create a fresh one, show popup.
//   6. If dismissed or submitted → do NOT show popup.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(): Promise<NextResponse> {
  const noPopup = { showPopup: false, sessionRecordId: null, hasReviewedBefore: false }

  try {
    // ── STEP 1: Auth ──────────────────────────────────────────────────────────
    const { userId } = await auth()
    if (!userId) return NextResponse.json(noPopup)

    // ── STEP 2: Resolve Supabase user ─────────────────────────────────────────
    const supabase: any = await createAdminClient()

    const { data: userRow, error: userError } = await supabase
      .from('users')
      .select('id, user_role')
      .eq('clerk_id', userId)
      .single()

    if (userError || !userRow) {
      console.warn('[review-session/check] User not found for clerk_id:', userId)
      return NextResponse.json(noPopup)
    }

    if ((userRow as any).user_role !== 'client') {
      return NextResponse.json(noPopup)
    }

    const supabaseUserId: string = (userRow as any).id

    // ── STEP 3: Check if user has ever reviewed the platform ─────────────────
    // If they have already given a review, we NEVER show the popup again.
    const { data: existingReview } = await supabase
      .from('platform_reviews')
      .select('id')
      .eq('user_id', supabaseUserId)
      .limit(1)
      .maybeSingle()

    if (existingReview) {
      return NextResponse.json({
        showPopup: false,
        sessionRecordId: null,
        hasReviewedBefore: true,
      })
    }

    const now = new Date()
    const nowISO = now.toISOString()

    // ── STEP 4: Get the most recent session record for this user ──────────────
    const { data: latestSession, error: fetchError } = await supabase
      .from('user_review_sessions')
      .select('*')
      .eq('user_id', supabaseUserId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (fetchError) {
      console.error('[review-session/check] Fetch error:', fetchError)
      return NextResponse.json(noPopup)
    }

    let sessionRecordId: string | null = null
    let showPopup = false

    if (!latestSession) {
      // ── CASE A: No session record at all — first time ever ──────────────────
      const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()

      const { data: newSession, error: insertError } = await supabase
        .from('user_review_sessions')
        .insert({
          user_id: supabaseUserId,
          session_token: supabaseUserId, // simplified: just use user_id as token
          popup_shown: false,
          review_submitted: false,
          popup_dismissed: false,
          expires_at: expiresAt,
        })
        .select('id')
        .single()

      if (insertError || !newSession) {
        console.error('[review-session/check] Insert error:', insertError)
        return NextResponse.json(noPopup)
      }

      sessionRecordId = newSession.id
      showPopup = true

    } else {
      const expiresAt = new Date(latestSession.expires_at)
      const isExpired = expiresAt <= now

      if (isExpired) {
        // ── CASE B: Session has expired (>24h old) — delete and create fresh ────
        // Delete all old sessions for this user
        await supabase
          .from('user_review_sessions')
          .delete()
          .eq('user_id', supabaseUserId)

        const newExpiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
        const { data: newSession, error: insertError } = await supabase
          .from('user_review_sessions')
          .insert({
            user_id: supabaseUserId,
            session_token: supabaseUserId,
            popup_shown: false,
            review_submitted: false,
            popup_dismissed: false,
            expires_at: newExpiresAt,
          })
          .select('id')
          .single()

        if (insertError || !newSession) {
          console.error('[review-session/check] Re-insert error:', insertError)
          return NextResponse.json(noPopup)
        }

        sessionRecordId = newSession.id
        showPopup = true

      } else {
        // ── CASE C: Active session exists — check if user has acted on it ────
        const alreadyHandled = latestSession.review_submitted || latestSession.popup_dismissed

        if (!alreadyHandled) {
          // User hasn't dismissed or submitted yet — show it again
          sessionRecordId = latestSession.id
          showPopup = true
        }
        // If dismissed/submitted → showPopup remains false (won't show again this cycle)
      }
    }

    return NextResponse.json({
      showPopup,
      sessionRecordId,
      hasReviewedBefore: false, // Since they are in this block, they haven't reviewed
    })

  } catch (err) {
    console.error('[review-session/check] Unexpected error:', err)
    return NextResponse.json(noPopup)
  }
}

