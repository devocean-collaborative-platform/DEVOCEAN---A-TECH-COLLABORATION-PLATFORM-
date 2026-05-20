import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkOnboarding, getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const likeSchema = z.object({
  opinion_id: z.string().uuid('opinion_id must be a valid UUID'),
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/opinions/like
//
// Toggles a like on an opinion for the authenticated user.
//   • If not liked → INSERT into opinion_likes   → returns { liked: true }
//   • If already liked → DELETE from opinion_likes → returns { liked: false }
//
// Manually keeps `opinions.like_count` in sync on every toggle for reliability.
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Onboarding Check ──────────────────────────────────────────────────
    const onboardingResp = await checkOnboarding(clerkId)
    if (onboardingResp) return onboardingResp

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = likeSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const { opinion_id } = parsed.data

    // ── Resolve Supabase user ─────────────────────────────────────────────
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found in database' }, { status: 404 })
    }

    const supabase = await createAdminClient()

    // ── Verify opinion exists ─────────────────────────────────────────────
    const { data: opinion, error: opinionFetchError } = await supabase
      .from('opinions')
      .select('id, user_id, like_count, title')
      .eq('id', opinion_id)
      .single()

    if (opinionFetchError || !opinion) {
      return Response.json({ error: 'Opinion not found' }, { status: 404 })
    }

    // ── Check existing like row ───────────────────────────────────────────
    const { data: existingLike, error: existingError } = await supabase
      .from('opinion_likes')
      .select('id')
      .eq('user_id', supabaseUserId)
      .eq('opinion_id', opinion_id)
      .maybeSingle() 

    if (existingError) {
      console.error('[like] Existing like check error:', existingError)
      return Response.json({ error: 'Failed to check like status' }, { status: 500 })
    }

    let liked: boolean

    if (existingLike) {
      // ── UNLIKE — DELETE row ──────────────────────────────────────────────
      const { error: deleteError } = await supabase
        .from('opinion_likes')
        .delete()
        .eq('id', existingLike.id)

      if (deleteError) {
        console.error('[like] DELETE error:', deleteError)
        return Response.json({ error: 'Failed to unlike opinion' }, { status: 500 })
      }

      liked = false
    } else {
      // ── LIKE — INSERT row ────────────────────────────────────────────────
      const { error: insertError } = await supabase
        .from('opinion_likes')
        .insert({ user_id: supabaseUserId, opinion_id })

      if (insertError) {
        // Handle race-condition duplicate
        if (insertError.code === '23505') {
          liked = true
        } else {
          console.error('[like] INSERT error:', insertError)
          return Response.json({ error: 'Failed to like opinion' }, { status: 500 })
        }
      } else {
        liked = true
        
        // ── Send Notification (Prevent Duplicates) ───────────────────────────
        if (opinion.user_id !== supabaseUserId) {
          // Check for existing unread notification to prevent spam
          const { data: existingNotif } = await supabase
            .from('notifications')
            .select('id')
            .eq('user_id', opinion.user_id)
            .eq('sender_id', supabaseUserId)
            .eq('type', 'opinion_liked')
            .eq('reference_id', opinion_id)
            .eq('is_read', false)
            .maybeSingle()

          if (!existingNotif) {
            const { data: fetchUser } = await supabase.from('users').select('full_name, avatar_url').eq('id', supabaseUserId).single()
            await supabase.from('notifications').insert({
              user_id: opinion.user_id,
              sender_id: supabaseUserId,
              type: 'opinion_liked',
              reference_id: opinion_id,
              reference_type: 'opinion',
              message: `${fetchUser?.full_name || 'Someone'} has liked your opinion "${opinion.title || 'post'}"`,
              action_data: fetchUser ? {
                sender_id: supabaseUserId,
                sender_name: fetchUser.full_name,
                sender_avatar: fetchUser.avatar_url,
                opinion_title: opinion.title || 'post'
              } : null
            })
          }
        }
      }
    }

    // ── Calculate refreshed like_count (source of truth) ───────────────────
    const { count: actualLikeCount, error: countError } = await supabase
      .from('opinion_likes')
      .select('*', { count: 'exact', head: true })
      .eq('opinion_id', opinion_id)

    // Fallback calculation if count query fails
    const finalLikeCount = (countError || actualLikeCount === null) 
      ? (liked ? (opinion.like_count || 0) + 1 : Math.max(0, (opinion.like_count || 0) - 1)) 
      : actualLikeCount

    // ── Update denormalized like_count on opinions table (Crucial for realtime) ──
    await supabase
      .from('opinions')
      .update({ like_count: finalLikeCount })
      .eq('id', opinion_id)

    return Response.json(
      {
        liked,
        like_count: finalLikeCount,
        opinion_id,
      },
      { status: 200 }
    )
  } catch (err) {
    console.error('[like] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

