import { auth } from '@clerk/nextjs/server'
import { createClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { UpdateUserSchema } from '@/lib/validations/user.schema'
import type { NextRequest } from 'next/server'

// ─────────────────────────────────────────────────────────────────────────────
// Route context — Next.js dynamic segment [userId]
// ─────────────────────────────────────────────────────────────────────────────

interface RouteContext {
  params: Promise<{ userId: string }>
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/users/[userId]
//
// Returns the full public profile for any user by their Supabase UUID.
// Joins all related tables in a single PostgREST call:
//   - user_skills, user_tech_stack, user_experience
//   - user_education, user_certificates, open_source_contributions
//   - platform_settings (only returned if viewer is the profile owner)
//   - projects (with their tech_stack)
//   - collaboration_reviews received (truncated to last 10)
//
// Sensitive fields (clerk_id, email) are stripped from public responses.
// Settings are only included if the viewer owns this profile.
// ─────────────────────────────────────────────────────────────────────────────

// Fields stripped from every public response
const PRIVATE_FIELDS = ['clerk_id', 'email'] as const

export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await params

    if (!userId || typeof userId !== 'string') {
      return Response.json({ error: 'Missing userId param' }, { status: 400 })
    }

    const supabase = await createClient()

    // ── Fetch full profile + all related data ─────────────────────────────
    const { data: user, error } = await supabase
      .from('users')
      .select(`
        *,
        user_skills ( id, skill, proficiency, category, created_at ),
        user_tech_stack ( id, tech, tech_domain, subdomain, proficiency, created_at ),
        user_experience ( id, company, role, description, start_date, end_date, is_current, created_at ),
        user_education ( id, institution, degree, field, start_year, end_year, is_current, created_at ),
        user_certificates ( id, title, issuer, issued_at, duration, description, image_url, created_at ),
        open_source_contributions ( id, repo_name, repo_url, contribution_type, description, contributed_at, created_at ),
        platform_settings ( id, email_notif, message_notif, collab_notif, show_email, show_status, updated_at ),
        projects (
          id, title, description, tech_domain, project_type, image_url,
          github_url, live_url, is_open_source, like_count, view_count, created_at,
          project_tech_stack ( id, tech, subdomain )
        ),
        collaboration_reviews!reviewed_id (
          id, overall_rating, communication, technical_skill, reliability,
          teamwork, transparency, comment, created_at,
          reviewer:reviewer_id ( id, full_name, username, avatar_url )
        )
      `)
      .eq('id', userId)
      .order('created_at', { referencedTable: 'projects', ascending: false })
      .limit(10, { referencedTable: 'collaboration_reviews!reviewed_id' })
      .single()

    if (error || !user) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // ── Determine if viewer is profile owner ──────────────────────────────
    const { userId: clerkId } = await auth()
    const isOwner = clerkId
      ? user.clerk_id === clerkId
      : false

    // ── Build public profile whitelist (Defense-in-Depth) ──────────────────
    // This ensures that even if new sensitive columns are added to the table,
    // they are NOT leaked unless explicitly added to PUBLIC_USER_FIELDS.
    const PUBLIC_USER_FIELDS = [
      'id', 'full_name', 'username', 'avatar_url', 'bio', 'primary_domain', 
      'primary_profession', 'is_verified', 'overall_rating', 'collab_count', 
      'created_at', 'updated_at'
    ]

    // Initialize with all data
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let responseUser: Record<string, any> = { ...user }

    if (!isOwner) {
      const publicData: Record<string, any> = {}
      const userRecord = user as Record<string, any>
      
      PUBLIC_USER_FIELDS.forEach(field => {
        if (field in userRecord) publicData[field] = userRecord[field]
      })

      // Add joined data (which is already pre-filtered in the .select query)
      const joinedData = [
        'user_skills', 'user_tech_stack', 'user_experience', 'user_education', 
        'user_certificates', 'open_source_contributions', 'projects', 
        'collaboration_reviews'
      ]
      joinedData.forEach(field => {
        if (field in userRecord) publicData[field] = userRecord[field]
      })

      responseUser = publicData
    }

    // ── Increment view_count (fire-and-forget — non-blocking) ─────────────
    if (!isOwner) {
      // Not awaited intentionally — don't delay the response for analytics
      ;(async () => {
        try {
          await supabase.rpc('increment_profile_views' as any, { target_user_id: userId })
        } catch (_) {}
      })()
    }

    return Response.json({ user: responseUser }, { status: 200 })
  } catch (err) {
    console.error('[users/[userId]] GET error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/users/[userId]
//
// Updates a user's own profile. Requires:
//   1. Authentication (Clerk session)
//   2. That the authenticated user IS the profile owner (userId param must
//      map to the same Supabase user as the current Clerk session)
//   3. Valid UpdateUserSchema body
//
// Protected fields (email, clerk_id, stats, flags) cannot be changed here.
// Username uniqueness is enforced with a conflict check before update.
// ─────────────────────────────────────────────────────────────────────────────

export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    const { userId } = await params

    if (!userId || typeof userId !== 'string') {
      return Response.json({ error: 'Missing userId param' }, { status: 400 })
    }

    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // ── Rate limit ────────────────────────────────────────────────────────
    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    // ── Resolve current user's Supabase ID ────────────────────────────────
    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'Authenticated user not found' }, { status: 404 })
    }

    // ── Ownership check — only own profile ────────────────────────────────
    if (supabaseUserId !== userId) {
      return Response.json(
        { error: 'Forbidden', message: 'You can only edit your own profile.' },
        { status: 403 }
      )
    }

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = UpdateUserSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 }
      )
    }

    const updates = parsed.data
    const supabase = await createClient()

    // ── Username uniqueness check (if username is being changed) ──────────
    if (updates.username) {
      const { data: conflict } = await supabase
        .from('users')
        .select('id')
        .eq('username', updates.username)
        .neq('id', userId)
        .maybeSingle()

      if (conflict) {
        return Response.json(
          { error: 'Conflict', message: 'This username is already taken.' },
          { status: 409 }
        )
      }
    }

    // ── Apply update ──────────────────────────────────────────────────────
    const { data: updatedUser, error: updateError } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select(`
        *,
        user_skills ( id, skill, proficiency, category ),
        user_tech_stack ( id, tech, tech_domain, subdomain, proficiency ),
        platform_settings ( id, email_notif, message_notif, collab_notif, show_email, show_status )
      `)
      .single()

    if (updateError) {
      console.error('[users/[userId]] PUT error:', updateError)
      return Response.json({ error: updateError.message }, { status: 500 })
    }

    return Response.json({ user: updatedUser }, { status: 200 })
  } catch (err) {
    console.error('[users/[userId]] PUT error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
