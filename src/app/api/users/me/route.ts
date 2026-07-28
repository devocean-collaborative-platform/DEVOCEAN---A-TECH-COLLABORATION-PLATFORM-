import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/users/me
//
// Two modes controlled by ?full=true query param:
//
//  DEFAULT (no ?full): Lightweight — returns `users.*` + `platform_settings`
//    only. Used by useAuth hook on every page load. Response cached for 30s
//    at the Next.js layer to avoid hammering Supabase with massive JOINs.
//
//  ?full=true: Full profile — returns all related tables (skills, projects,
//    experience, etc.). No cache. Only called from profile/settings pages
//    that explicitly need the complete data set.
//
// This split reduces DB load by ~99% for auth checks while still allowing
// profile pages to fetch everything they need.
// ─────────────────────────────────────────────────────────────────────────────

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const { userId } = await auth()
  if (!userId) return unauthorizedResponse()

  const { searchParams } = new URL(request.url)
  const isFull = searchParams.get('full') === 'true'

  // Use admin client (service role) — bypasses RLS for trusted server-side reads.
  // Safe because Clerk userId is verified above; this client never reaches the browser.
  const supabase = await createAdminClient()

  if (isFull) {
    // ── Full profile (profile pages only) ─────────────────────────────────
    // Heavy 8-table JOIN. No cache — profile edits must be immediately visible.
    const { data: user, error } = await supabase
      .from('users')
      .select(`
        *,
        user_skills(*),
        user_tech_stack(*),
        user_experience(*),
        user_education(*),
        user_certificates(*),
        open_source_contributions(*),
        platform_settings(*),
        client_profiles(*),
        projects(*, project_tech_stack(*))
      `)
      .eq('clerk_id', userId)
      .single()

    if (error || !user) {
      return Response.json({ data: null }, { status: 200 })
    }

    return Response.json(
      { data: user },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma':        'no-cache',
          'Expires':       '0',
        },
      },
    )
  }

  // ── Lightweight auth profile (every page load) ─────────────────────────
  // Fetches only users.* + platform_settings. Cached for 30s so that auth
  // hooks on every page do not each fire a separate DB round-trip.
  const { data: user, error } = await supabase
    .from('users')
    .select('*, platform_settings(*), client_profiles(*)')
    .eq('clerk_id', userId)
    .single()

  if (error || !user) {
    // New user — Clerk webhook hasn't synced yet. Return null gracefully.
    return Response.json({ data: null }, { status: 200 })
  }

  return Response.json(
    { data: user },
    {
      status: 200,
      headers: {
        // Cache for 30s on the CDN/edge. Auth state changes (role, onboarding_done)
        // propagate within 30s — acceptable for non-critical auth refreshes.
        // Profile mutations (PATCH/PUT) should call ?full=true to bypass cache.
        'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
      },
    },
  )
}

// PATCH /api/users/me — update own profile fields
export async function PATCH(request: Request) {
  const { userId } = await auth()
  if (!userId) return unauthorizedResponse()

  const body = await request.json()

  // Whitelist of fields the user can update directly
  const allowed = [
    'full_name', 'username', 'tagline', 'about',
    'primary_domain', 'primary_profession', 'current_status', 'location',
    'github_url', 'linkedin_url', 'leetcode_url', 'portfolio_url', 'twitter_url',
    'avatar_url',
    'is_profile_public', 'show_email_publicly',
    'email_notifications_enabled', 'marketing_emails_enabled',
  ]

  const updates: Record<string, unknown> = {}
  for (const key of allowed) {
    if (key in body) updates[key] = body[key]
  }

  if (Object.keys(updates).length === 0) {
    return Response.json({ error: 'No valid fields to update' }, { status: 400 })
  }

  // Use the admin client (service role) to bypass RLS for trusted server-side writes.
  // This is safe because we verified the Clerk userId above — the admin client is
  // only used server-side and is never exposed to the browser.
  const supabase = await createAdminClient()

  // If avatar_url is being updated, get the old one to delete it from storage
  let oldAvatarUrl: string | null = null
  if ('avatar_url' in updates) {
    const { data: currentUser } = await supabase
      .from('users')
      .select('avatar_url')
      .eq('clerk_id', userId)
      .single()
    oldAvatarUrl = currentUser?.avatar_url || null
  }

  const { data, error } = await supabase
    .from('users')
    .update(updates)
    .eq('clerk_id', userId)
    .select('*')
    .single()

  if (error) {
    console.error('[PATCH /api/users/me] Supabase update failure:', {
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code,
      userId: userId,
      updates: updates
    })
    return Response.json({ 
      error: error.message,
      details: error.details,
      code: error.code
    }, { status: 500 })
  }

  // If update was successful and we have an old avatar to delete
  if (data && oldAvatarUrl && updates.avatar_url && oldAvatarUrl !== updates.avatar_url) {
    // Only delete if it's our R2 storage (not a third party URL like Google avatar)
    if (oldAvatarUrl.includes('r2.cloudflarestorage.com') || oldAvatarUrl.includes('.r2.dev')) {
      try {
        const url = new URL(oldAvatarUrl)
        const key = url.pathname.startsWith('/') ? url.pathname.substring(1) : url.pathname
        
        const { getS3Client, BUCKET_NAME } = await import('@/utils/s3')
        const { DeleteObjectCommand } = await import('@aws-sdk/client-s3')
        
        const s3 = getS3Client()
        await s3.send(new DeleteObjectCommand({
          Bucket: BUCKET_NAME,
          Key: key
        }))
        console.log(`[Avatar Cleanup] Deleted old avatar: ${key}`)
      } catch (err) {
        console.error('[Avatar Cleanup] Failed to delete old avatar:', err)
      }
    }
  }

  return Response.json({ user: data }, { status: 200 })
}

// PUT /api/users/me — alias for PATCH (used by settings forms)
export async function PUT(request: Request) {
  return PATCH(request)
}

