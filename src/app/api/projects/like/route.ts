import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { checkOnboarding, getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const likeSchema = z.object({
  project_id: z.string().uuid('project_id must be a valid UUID'),
})

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/projects/like
//
// Toggles a like on a project for the authenticated user.
//   • If not liked → INSERT into project_likes   → returns { liked: true }
//   • If already liked → DELETE from project_likes → returns { liked: false }
//
// DB trigger `trg_update_like_count` (fn_update_like_count) automatically
// keeps `projects.like_count` in sync on every INSERT/DELETE — no manual
// counter update needed here.
//
// Response always includes the new `like_count` for the project so
// the client can reconcile optimistic state.
// ─────────────────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Onboarding Check ──────────────────────────────────────────────────
    const onboardingResp = await checkOnboarding(clerkId)
    if (onboardingResp) return onboardingResp

    // ── Rate limit (shared general limiter — 100 req / 60 s) ─────────────
    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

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

    const { project_id } = parsed.data

    const supabase = await createAdminClient()

    const { data: currentUser, error: userError } = await supabase
      .from('users')
      .select('id, full_name')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !currentUser) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const supabaseUserId = currentUser.id

    // ── Verify project exists ─────────────────────────────────────────────
    const { data: project, error: projectFetchError } = await supabase
      .from('projects')
      .select('id, user_id, title, like_count')
      .eq('id', project_id)
      .single()

    if (projectFetchError || !project) {
      return Response.json({ error: 'Project not found' }, { status: 404 })
    }

    // ── Check existing like row ───────────────────────────────────────────
    const { data: existingLike, error: existingError } = await supabase
      .from('project_likes')
      .select('id')
      .eq('user_id', supabaseUserId)
      .eq('project_id', project_id)
      .maybeSingle()               // returns null (not error) when no row found

    if (existingError) {
      console.error('[like] Existing like check error:', existingError)
      return Response.json({ error: 'Failed to check like status' }, { status: 500 })
    }

    let liked: boolean

    if (existingLike) {
      // ── UNLIKE — DELETE triggers fn_update_like_count (−1) ───────────────
      const { error: deleteError } = await supabase
        .from('project_likes')
        .delete()
        .eq('id', existingLike.id)

      if (deleteError) {
        console.error('[like] DELETE error:', deleteError)
        return Response.json({ error: 'Failed to unlike project' }, { status: 500 })
      }

      liked = false
    } else {
      // ── LIKE — INSERT triggers fn_update_like_count (+1) ─────────────────
      const { error: insertError } = await supabase
        .from('project_likes')
        .insert({ user_id: supabaseUserId, project_id })

      if (insertError) {
        // Handle race-condition duplicate (unique constraint violation)
        if (insertError.code === '23505') {
          // Already liked by a concurrent request — treat as liked
          liked = true
        } else {
          console.error('[like] INSERT error:', insertError)
          return Response.json({ error: 'Failed to like project' }, { status: 500 })
        }
      } else {
        liked = true

        // ── Send Notification ──────────────────────────────────────────────
        // Only send if someone ELSE likes the project
        if (project.user_id !== supabaseUserId) {
          // Check for existing unread notification to prevent spam
          const { data: existingNotif } = await supabase
            .from('notifications')
            .select('id')
            .eq('user_id', project.user_id)
            .eq('sender_id', supabaseUserId)
            .eq('type', 'project_liked')
            .eq('reference_id', project_id)
            .eq('is_read', false)
            .maybeSingle()

          if (!existingNotif) {
            await supabase.from('notifications').insert({
              user_id:        project.user_id,
              sender_id:      supabaseUserId, // [STABILITY] Explicit sender ID
              type:           'project_liked',
              reference_id:   project_id,
              reference_type: 'projects',
              message:        `${currentUser.full_name} liked your project: ${project.title}`,
              action_data: {
                sender_id: supabaseUserId,
                sender_name: currentUser.full_name,
                project_title: project.title || 'project'
              }
            })
          }
        }
      }
    }

    // ── Fetch refreshed like_count directly from project_likes ────────────────
    const { count: actualLikeCount, error: countError } = await supabase
      .from('project_likes')
      .select('*', { count: 'exact', head: true })
      .eq('project_id', project_id)

    const finalLikeCount = countError || actualLikeCount === null ? (liked ? (project.like_count || 0) + 1 : Math.max(0, (project.like_count || 0) - 1)) : actualLikeCount

    // ── Update the projects table explicitly (NOT NEEDED, handled by trigger)
    // await supabase.from('projects').update({ like_count: finalLikeCount }).eq('id', project_id)

    return Response.json(
      {
        liked,
        like_count: finalLikeCount,
        project_id,
      },
      { status: 200 }
    )
  } catch (err) {
    console.error('[like] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

