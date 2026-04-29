import { auth, currentUser } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'

const onboardingSchema = z.object({
  full_name:          z.string().min(2).max(60),
  username:           z.string().min(3).max(30).regex(/^[a-z0-9_-]+$/, 'Only lowercase, numbers, _ or -'),
  user_role:          z.enum(['developer', 'client']),
  current_status:     z.enum(['open', 'in_team', 'busy']).optional(),
  primary_domain:     z.string().optional(),
  primary_profession: z.string().min(1),
  company_name:       z.string().optional(),
  industry:           z.string().optional(),
  tagline:            z.string().max(120).optional(),
  about:              z.string().max(500).optional(),
  discovered_via:     z.enum(['friend','social_media','search','reddit','youtube','other']).optional(),
}).superRefine((data, ctx) => {
  if (data.user_role === 'developer') {
    if (!data.primary_domain) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Domain is required", path: ['primary_domain'] });
    if (!data.current_status) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Status is required", path: ['current_status'] });
  } else if (data.user_role === 'client') {
    if (!data.company_name) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Company Name is required", path: ['company_name'] });
    if (!data.industry)     ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Industry is required", path: ['industry'] });
  }
})

// POST /api/onboarding
export async function POST(request: Request) {
  const { userId: clerkId } = await auth()
  const clerkUser = await currentUser()
  if (!clerkId || !clerkUser) return unauthorizedResponse()

  const body = await request.json()
  if (body && typeof body.username === 'string') {
    body.username = body.username.toLowerCase().trim()
  }

  const parsed = onboardingSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({
      error: 'Validation failed',
      message: 'Please check the highlighted fields.',
      issues: parsed.error.flatten().fieldErrors,
    }, { status: 400 })
  }

  const supabase = await createAdminClient()
  const { user_role, company_name, industry, discovered_via, ...userFields } = parsed.data
  const primaryEmail = clerkUser.emailAddresses
    .find(e => e.id === clerkUser.primaryEmailAddressId)?.emailAddress ?? ''

  let finalUserId: string | null = null

  // ─────────────────────────────────────────────────────────────
  // STEP 1: Resolve the Supabase UUID for this Clerk user.
  // ─────────────────────────────────────────────────────────────
  const { data: existingUser, error: lookupErr } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .maybeSingle()

  if (existingUser) {
    finalUserId = existingUser.id
    console.log(`[Onboarding] Found existing user: ${finalUserId}`)
  } else {
    // Create new user if not found
    console.log(`[Onboarding] Creating new user for clerkId: ${clerkId}`)
    const { data: newUser, error: createErr } = await supabase
      .from('users')
      .insert({
        clerk_id: clerkId,
        full_name: userFields.full_name,
        username: userFields.username,
        email: primaryEmail,
        avatar_url: clerkUser.imageUrl,
        user_role: 'developer', // Temp role, finalized in Step 3
        onboarding_done: false,
      })
      .select('id')
      .single()

    if (createErr) {
      console.error('[Onboarding] Error creating user:', createErr)
      // Check if user was created in the meantime (race condition)
      const { data: retryUser } = await supabase
        .from('users')
        .select('id')
        .eq('clerk_id', clerkId)
        .single()
      
      finalUserId = retryUser?.id || null
    } else {
      finalUserId = newUser?.id || null
    }
  }

  if (!finalUserId) {
    console.error('[Onboarding] Could not resolve Supabase UUID for clerk_id:', clerkId)
    return Response.json({ error: 'Account setup failed. Please try again or sign out.' }, { status: 500 })
  }

  console.log(`[Onboarding] UUID resolved: ${finalUserId} | Role: ${user_role}`)

  // ─────────────────────────────────────────────────────────────
  // STEP 2: Create client_profiles BEFORE updating user_role.
  // This is critical — the trigger fires on role update if role = 'client',
  // so we create the profile manually first to avoid the FK race.
  // ─────────────────────────────────────────────────────────────
  if (user_role === 'client') {
    // Ensure display_name satisfies the CHECK (BETWEEN 2 AND 80)
    let displayName = (userFields.full_name || 'Client').trim()
    if (displayName.length < 2) displayName = (displayName + " User").slice(0, 80)
    if (displayName.length > 80) displayName = displayName.slice(0, 80)

    // 4. Sanitize Enum-like fields
    const validSizes = ['1-10', '11-50', '51-200', '201-500', '500+']
    const validIndustries = ['fintech', 'healthtech', 'ecommerce', 'web3', 'saas', 'other']

    let finalIndustry = (industry || 'other').toLowerCase().trim()
    if (!validIndustries.includes(finalIndustry)) finalIndustry = 'other'

    let finalSize = (body.company_size || '').trim()
    if (finalSize === '' || !validSizes.includes(finalSize)) finalSize = null

    const { error: profileErr } = await supabase
      .from('client_profiles')
      .upsert({
        user_id:             finalUserId as any, 
        display_name:        displayName,
        company_name:        (company_name || 'Individual').trim().slice(0, 100),
        industry:            finalIndustry,
        company_size:        finalSize,
        tagline:             userFields.tagline ? userFields.tagline.trim().slice(0, 120) : null,
        position_in_company: (userFields.primary_profession || 'Founder').trim().slice(0, 100),
        location:            'Remote',
        timezone:            'Asia/Kolkata',
        profile_visibility:  'developers_only',
        updated_at:          new Date().toISOString()
      }, { onConflict: 'user_id' })

    if (profileErr) {
      console.error('[Onboarding] client_profiles upsert failed:', {
        error: profileErr,
        userId: finalUserId,
        displayName: displayName
      })
      return Response.json({
        error: 'Profile creation failed.',
        message: profileErr.message,
        detail: profileErr.hint || 'Check database constraints.',
        code: profileErr.code
      }, { status: 500 })
    }
    console.log(`[Onboarding] client_profiles row created/updated for ${finalUserId}`)
  }

  // ─────────────────────────────────────────────────────────────
  // STEP 3: Update the users row with all form data + finalize role.
  // Done AFTER profile creation so triggers can't race against us.
  // ─────────────────────────────────────────────────────────────
  const { error: userUpdateErr } = await supabase
    .from('users')
    .update({
      full_name:          userFields.full_name,
      username:           userFields.username,
      primary_profession: userFields.primary_profession,
      tagline:            userFields.tagline ?? null,
      about:              userFields.about ?? null,
      current_status:     userFields.current_status ?? 'open',
      primary_domain:     userFields.primary_domain ?? null,
      avatar_url:         clerkUser.imageUrl,
      email:              primaryEmail,
      user_role:          user_role as any,
      role_selected_at:   new Date().toISOString(),
      role_locked:        true,
      onboarding_done:    true,
    })
    .eq('id', finalUserId)

  if (userUpdateErr) {
    console.error('[Onboarding] User update failed:', userUpdateErr)
    return Response.json({
      error: 'Failed to finalize your profile. Please try again.',
      detail: userUpdateErr.message,
    }, { status: 500 })
  }

  // ─────────────────────────────────────────────────────────────
  // STEP 4: Ensure platform_settings row exists.
  // ─────────────────────────────────────────────────────────────
  await supabase
    .from('platform_settings')
    .upsert({ user_id: finalUserId }, { onConflict: 'user_id', ignoreDuplicates: true })

  console.log(`[Onboarding] Complete for ${finalUserId}`)
  return Response.json({ success: true, onboarding_done: true }, { status: 200 })
}
