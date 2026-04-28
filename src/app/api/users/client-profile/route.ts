import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

// GET /api/users/client-profile — returns the current client's profile
export async function GET() {
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const supabase = await createClient()

  // First get the user to check role and get internal ID
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, user_role')
    .eq('clerk_id', clerkId)
    .single()

  if (userError || !user) {
    return Response.json({ error: 'User not found' }, { status: 404 })
  }

  // We allow fetching even if not a client yet, so the user can fill the form to become one
  // However, we only return a profile if one actually exists.

  const { data: profile, error: profileError } = await supabase
    .from('client_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profileError) {
    return Response.json({ error: profileError.message }, { status: 500 })
  }

  return Response.json({ data: profile || null }, { status: 200 })
}

// PATCH /api/users/client-profile — update client profile fields
export async function PATCH(request: Request) {
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const body = await request.json()
  const supabase = await createAdminClient()

  // 1. Get internal user ID and role info
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, user_role, full_name, role_locked')
    .eq('clerk_id', clerkId)
    .single()

  if (userError || !user) {
    return Response.json({ error: 'User not found' }, { status: 404 })
  }

  // 2. Separate updates for users table and client_profiles table
  const userFields = ['full_name', 'avatar_url']
  const profileFields = [
    'display_name', 'position_in_company', 'company_name', 
    'company_website', 'industry', 'company_size', 'location', 
    'timezone', 'about', 'is_hiring', 'linkedin_url', 
    'twitter_url', 'github_url', 'banner_url'
  ]

  const userUpdates: Record<string, any> = {}
  const profileUpdates: Record<string, any> = {}

  // ROLE CHECK LOGIC:
  // If user is already a client, it's fine.
  // If user is a developer AND role is NOT locked, allow them to become a client.
  // If role IS locked and they are a developer, block them.
  if (user.user_role && user.user_role !== 'client') {
    if (user.role_locked) {
      return Response.json({ 
        error: 'Forbidden', 
        message: 'Your account is locked to the Developer role. Contact support to change roles.' 
      }, { status: 403 })
    }
    // Allow switching from developer to client if not locked
    userUpdates.user_role = 'client'
  }

  // If user role is null, we should set it to client
  if (!user.user_role) {
    userUpdates.user_role = 'client'
  }

  for (const field of userFields) {
    if (field in body) userUpdates[field] = body[field]
  }

  for (const field of profileFields) {
    if (field in body) profileUpdates[field] = body[field]
  }

  // 3. Update users table if needed
  if (Object.keys(userUpdates).length > 0) {
    const { error: uErr } = await supabase
      .from('users')
      .update(userUpdates)
      .eq('id', user.id)
    
    if (uErr) return Response.json({ error: uErr.message }, { status: 500 })
  }

  // 4. Upsert client_profiles table
  // We should ALWAYS ensure the client_profiles row exists if the user is a client
  const isClient = userUpdates.user_role === 'client' || user.user_role === 'client'
  
  if (isClient) {
    // Fetch existing profile first to see if we have a display_name
    const { data: existingProfile } = await supabase
      .from('client_profiles')
      .select('display_name, timezone')
      .eq('user_id', user.id)
      .maybeSingle()

    // Ensure display_name satisfies the CHECK (BETWEEN 2 AND 80)
    let displayName = (profileUpdates.display_name || existingProfile?.display_name || userUpdates.full_name || user.full_name || 'Client').trim()
    if (displayName.length < 2) displayName = (displayName + " User").slice(0, 80)
    if (displayName.length > 80) displayName = displayName.slice(0, 80)

    // 4. Sanitize Enum-like fields to prevent CHECK constraint violations
    const validSizes = ['1-10', '11-50', '51-200', '201-500', '500+']
    const validIndustries = ['fintech', 'healthtech', 'ecommerce', 'web3', 'saas', 'other']

    const upsertData: Record<string, any> = {
      user_id: user.id,
      display_name: displayName,
      timezone: (profileUpdates.timezone || existingProfile?.timezone || 'Asia/Kolkata').trim().slice(0, 50),
      ...profileUpdates,
      updated_at: new Date().toISOString()
    }

    // Map empty strings or invalid values to NULL for CHECK constraints
    if (!upsertData.company_size || !validSizes.includes(upsertData.company_size)) {
      upsertData.company_size = null
    }
    if (!upsertData.industry || !validIndustries.includes(upsertData.industry)) {
      upsertData.industry = null
    }

    // Truncate fields to match DB constraints
    if (upsertData.company_name) upsertData.company_name = upsertData.company_name.trim().slice(0, 100)
    if (upsertData.industry) upsertData.industry = upsertData.industry.trim().slice(0, 80)
    if (upsertData.tagline) upsertData.tagline = upsertData.tagline.trim().slice(0, 120)
    if (upsertData.position_in_company) upsertData.position_in_company = upsertData.position_in_company.trim().slice(0, 100)
    if (upsertData.location) upsertData.location = upsertData.location.trim().slice(0, 100)
    if (upsertData.about) upsertData.about = upsertData.about.trim().slice(0, 1000)

    const { error: pErr } = await supabase
      .from('client_profiles')
      .upsert(upsertData as any, { onConflict: 'user_id' })
    
    if (pErr) {
      console.error('[ClientProfile] Upsert failed:', pErr)
      return Response.json({ error: pErr.message, detail: pErr.hint }, { status: 500 })
    }
  }

  return Response.json({ success: true }, { status: 200 })
}
