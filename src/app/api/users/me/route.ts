import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

// GET /api/users/me — returns the current authenticated user's full profile
export async function GET() {
  const { userId } = await auth()
  if (!userId) return unauthorizedResponse()

  const supabase = await createClient()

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
      projects(*, project_tech_stack(*))
    `)
    .eq('clerk_id', userId)
    .single()

  if (error || !user) {
    // New user — Clerk webhook hasn't synced yet. Return null gracefully.
    return Response.json({ data: null }, { status: 200 })
  }

  return Response.json({ data: user }, { status: 200 })
}

// PATCH /api/users/me — update own profile fields
export async function PATCH(request: Request) {
  const { userId } = await auth()
  if (!userId) return unauthorizedResponse()

  const body = await request.json()

  // Whitelist of fields the user can update directly
  const allowed = [
    'full_name', 'username', 'tagline', 'about',
    'primary_domain', 'primary_profession', 'current_status',
    'github_url', 'linkedin_url', 'portfolio_url', 'twitter_url',
    'avatar_url',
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

  return Response.json({ user: data }, { status: 200 })
}

// PUT /api/users/me — alias for PATCH (used by settings forms)
export async function PUT(request: Request) {
  return PATCH(request)
}

