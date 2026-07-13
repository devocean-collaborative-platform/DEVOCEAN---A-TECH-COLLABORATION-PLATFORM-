import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

export const dynamic = 'force-dynamic'

// GET /api/users/client-profile — returns the current client's profile
export async function GET() {
  const { userId: clerkId } = await auth()
  if (!clerkId) return unauthorizedResponse()

  const supabase = await createClient()

  // First get the user to check role and get internal ID
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id, user_role, full_name, avatar_url, about, portfolio_url')
    .eq('clerk_id', clerkId)
    .single()

  if (userError || !user) {
    return Response.json({ error: 'User not found' }, { status: 404 })
  }

  // We allow fetching even if not a client yet, so the user can fill the form to become one
  // However, we only return a profile if one actually exists.

  const { data: profile, error: profileError } = await supabase
    .from('client_profiles')
    .select('*, users!inner(full_name, avatar_url, about)')
    .eq('user_id', user.id)
    .maybeSingle()

  const { data: settings } = await supabase
    .from('platform_settings')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profileError) {
    return Response.json({ error: profileError.message }, { status: 500 })
  }

  // Flatten the users join for easier client-side consumption
  const flattenedProfile = profile ? {
    ...profile,
    company_description: profile.about, // Company bio is stored in client_profiles.about
    full_name: (profile as any).users?.full_name || (user as any).full_name,
    avatar_url: (profile as any).users?.avatar_url || (user as any).avatar_url,
    about: (profile as any).users?.about || (user as any).about, // Personal bio is in users.about
    portfolio_url: (user as any).portfolio_url
  } : null

  return Response.json({ data: flattenedProfile, settings: settings || null }, { status: 200 })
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
    .select('id, user_role, full_name, avatar_url, about, role_locked')
    .eq('clerk_id', clerkId)
    .single()

  if (userError || !user) {
    return Response.json({ error: 'User not found' }, { status: 404 })
  }

  // 2. Separate updates for users table, client_profiles table, and platform_settings
  const userFields = ['full_name', 'avatar_url', 'portfolio_url', 'about']
  const profileFields = [
    'display_name', 'position_in_company', 'company_name', 
    'company_website', 'industry', 'company_size', 'location', 
    'timezone', 'is_hiring', 'linkedin_url', 
    'twitter_url', 'github_url', 'banner_url', 'tagline', 
    'profile_visibility', 'avatar_url',
    'project_types', 'tech_domains', 'budget_min', 'budget_max', 'auto_archive_days',
    'billing_email', 'billing_currency'
  ]
  const settingsFields = [
    'email_notif', 'collab_notif', 'message_notif', 
    'show_status', 'show_email'
  ]

  const userUpdates: Record<string, any> = {}
  const profileUpdates: Record<string, any> = {}
  const settingsUpdates: Record<string, any> = {}

  // ROLE CHECK LOGIC:
  if ((user as any).user_role && (user as any).user_role !== 'client') {
    if ((user as any).role_locked) {
      return Response.json({ 
        error: 'Forbidden', 
        message: 'Your account is locked to the Developer role.' 
      }, { status: 403 })
    }
    userUpdates.user_role = 'client'
  }

  if (!(user as any).user_role) userUpdates.user_role = 'client'

  for (const field of userFields) {
    if (field in body) userUpdates[field] = body[field]
  }

  for (const field of profileFields) {
    if (field in body) profileUpdates[field] = body[field]
  }

  for (const field of settingsFields) {
    if (field in body) settingsUpdates[field] = body[field]
  }

  // Map company_description from body to client_profiles.about
  if ('company_description' in body) {
    profileUpdates.about = body.company_description
  }

  // Handle mapping from visibility to profile_visibility if needed
  if ('visibility' in body) {
    profileUpdates.profile_visibility = body.visibility
  }
  
  // Sync visibility to the global users table for universal search filtering
  if ('profile_visibility' in profileUpdates) {
    userUpdates.is_profile_public = profileUpdates.profile_visibility !== 'private'
  }

  // 3. Update users table
  if (Object.keys(userUpdates).length > 0) {
    await supabase.from('users').update(userUpdates).eq('id', user.id)
  }

  // 4. Update platform_settings
  if (Object.keys(settingsUpdates).length > 0) {
    await supabase
      .from('platform_settings')
      .upsert({ user_id: user.id, ...settingsUpdates }, { onConflict: 'user_id' })
  }

  // 5. Upsert client_profiles table
  const isClient = userUpdates.user_role === 'client' || user.user_role === 'client'
  
  if (isClient) {
    const { data: existingProfile } = await supabase
      .from('client_profiles')
      .select('display_name, timezone, about, tagline')
      .eq('user_id', user.id)
      .maybeSingle()

    let displayName = (profileUpdates.display_name || existingProfile?.display_name || userUpdates.full_name || (user as any).full_name || 'Client').trim()
    if (displayName.length < 2) displayName = (displayName + " User").slice(0, 80)
    if (displayName.length > 80) displayName = displayName.slice(0, 80)

    const upsertData: Record<string, any> = {
      ...profileUpdates,
      user_id: user.id,
      display_name: displayName,
      timezone: (profileUpdates.timezone || existingProfile?.timezone || 'Asia/Kolkata').trim().slice(0, 50),
      updated_at: new Date().toISOString()
    }

    // Sanitize and trim text fields
    if (upsertData.company_name) {
      upsertData.company_name = upsertData.company_name.trim().slice(0, 100);
    }
    
    if (upsertData.tagline) upsertData.tagline = upsertData.tagline.trim().slice(0, 250)
    if (upsertData.position_in_company) upsertData.position_in_company = upsertData.position_in_company.trim().slice(0, 100)
    if (upsertData.location) upsertData.location = upsertData.location.trim().slice(0, 100)
    if (upsertData.about) upsertData.about = upsertData.about.trim().slice(0, 2000)
    if (upsertData.billing_email) upsertData.billing_email = upsertData.billing_email.trim().slice(0, 255)
    if (upsertData.billing_currency) upsertData.billing_currency = upsertData.billing_currency.trim().slice(0, 10)

    const { error: pErr } = await supabase
      .from('client_profiles')
      .upsert(upsertData as any, { onConflict: 'user_id' })
    
    if (pErr) {
      console.error('[ClientProfile] Upsert failed:', pErr)
      return Response.json({ error: pErr.message }, { status: 500 })
    }
  }

  return Response.json({ success: true }, { status: 200 })
}
