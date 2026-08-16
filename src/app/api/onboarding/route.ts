import { auth, currentUser, clerkClient } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import { safeRelinkClerkId } from '@/lib/auth-relink'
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
  tagline:            z.string().max(250).optional(),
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
  try {
    const { userId: clerkId } = await auth()
    const clerkUser = await currentUser()
    if (!clerkId || !clerkUser) return unauthorizedResponse()

    const body = await request.json()
    // Normalization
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
    
    // Safer email extraction
    const primaryEmail = clerkUser.emailAddresses.find(e => e.id === clerkUser.primaryEmailAddressId)?.emailAddress 
      || clerkUser.emailAddresses[0]?.emailAddress 
      || ''

    if (!primaryEmail) {
      console.error('[Onboarding] No email found for user:', clerkId)
      return Response.json({ error: 'No email address found in your account.' }, { status: 400 })
    }

    let finalUserId: string | null = null

    // STEP 1: Resolve or Create the Supabase user
    let existingUser = null
    const { data: foundUser, error: lookupErr } = await supabase
      .from('users')
      .select('id, role_locked, is_banned, is_suspended, clerk_id')
      .eq('clerk_id', clerkId)
      .maybeSingle()

    if (lookupErr) {
      console.error('[Onboarding] Lookup error:', lookupErr)
    }
    existingUser = foundUser

    if (existingUser?.is_banned || existingUser?.is_suspended) {
      console.log(`[Onboarding] Banned/Suspended user attempted access: ${existingUser.id}`)
      return Response.json({
        error: 'Account restricted',
        message: "you can't make your profile as you are restricted"
      }, { status: 403 })
    }

    // Fallback: If not found by Clerk ID, check if there is an existing user with the same verified email address.
    // Since Clerk verifies the email address before sign-in, we can trust that the current user owns it.
    if (!existingUser && primaryEmail) {
      console.log(`[Onboarding] Clerk ID ${clerkId} not found. Checking by email: ${primaryEmail}`)
      const { data: userByEmail, error: emailErr } = await supabase
        .from('users')
        .select('id, role_locked, is_banned, is_suspended, clerk_id')
        .eq('email', primaryEmail)
        .maybeSingle()

      if (emailErr) {
        console.error('[Onboarding] Email lookup error:', emailErr)
      }

      if (userByEmail) {
        if (userByEmail.is_banned || userByEmail.is_suspended) {
          console.log(`[Onboarding] Banned/Suspended email lookup hit: ${userByEmail.id}. Access denied.`)
          return Response.json({
            error: 'Account restricted',
            message: "you can't make your profile as you are restricted"
          }, { status: 403 })
        }

        console.log(`[Onboarding] Found existing user by email: ${userByEmail.id}. Relinking clerk_id from ${userByEmail.clerk_id} to new Clerk ID: ${clerkId}`)
        const { success, error: relinkErr } = await safeRelinkClerkId(
          supabase,
          userByEmail.id,
          userByEmail.clerk_id,
          clerkId
        )

        if (!success) {
          console.error('[Onboarding] Failed to safely update clerk_id for user:', relinkErr)
        } else {
          existingUser = {
            ...userByEmail,
            clerk_id: clerkId
          }
        }
      }
    }

    if (existingUser) {
      finalUserId = existingUser.id
      console.log(`[Onboarding] Resolved existing user: ${finalUserId}`)
    } else {
      console.log(`[Onboarding] Creating new user for clerkId: ${clerkId}`)
      const { data: newUser, error: createErr } = await supabase
        .from('users')
        .insert({
          clerk_id: clerkId,
          full_name: userFields.full_name,
          username: userFields.username,
          email: primaryEmail,
          avatar_url: clerkUser.imageUrl,
          user_role: 'developer', // Temp role
          onboarding_done: false,
        })
        .select('id')
        .single()

      if (createErr) {
        console.error('[Onboarding] Error creating user:', createErr)

        // Handle broken trigger referencing user_subscriptions
        if (createErr.message?.includes('user_subscriptions') && createErr.message?.includes('does not exist')) {
          console.error('[Onboarding] CRITICAL: Broken DB trigger references user_subscriptions table. This must be fixed in Supabase SQL editor.')
          return Response.json({
            error: 'Database configuration error',
            message: 'Our database has a configuration issue affecting new account creation. Please contact support at support@devocean.in and we will fix your account within minutes.',
            code: 'TRIGGER_ERROR',
          }, { status: 500 })
        }

        if (createErr.code === '23505') {
          // Could be username OR clerk_id duplicate
          if (createErr.message?.includes('clerk_id')) {
            // Race condition: user already exists, just look it up
            const { data: raceUser } = await supabase
              .from('users')
              .select('id')
              .eq('clerk_id', clerkId)
              .maybeSingle()
            finalUserId = raceUser?.id || null
          } else {
            return Response.json({
              error: 'Validation failed',
              message: 'Username is already taken. Please choose another.',
              issues: { username: ['Username is already taken.'] }
            }, { status: 400 })
          }
        } else {
          // Fallback to lookup in case of race condition
          const { data: retryUser } = await supabase
            .from('users')
            .select('id')
            .eq('clerk_id', clerkId)
            .maybeSingle()
          
          finalUserId = retryUser?.id || null
        }
      } else {
        finalUserId = newUser?.id || null
      }
    }

    if (!finalUserId) {
      return Response.json({ error: 'Failed to resolve your profile ID.' }, { status: 500 })
    }


    // STEP 2: Client Profile Upsert
    if (user_role === 'client') {
      let displayName = (userFields.full_name || 'Client').trim()
      if (displayName.length < 2) displayName = (displayName + " User").slice(0, 80)
      if (displayName.length > 80) displayName = displayName.slice(0, 80)

      const validSizes = ['1-10', '11-50', '51-200', '201-500', '500+']
      const validIndustries = ['fintech', 'healthtech', 'ecommerce', 'web3', 'saas', 'other']

      let finalIndustry = (industry || 'other').toLowerCase().trim()
      if (!validIndustries.includes(finalIndustry)) finalIndustry = 'other'

      let finalSize = (body.company_size || '').trim()
      if (finalSize === '' || !validSizes.includes(finalSize)) finalSize = null

      const { error: profileErr } = await supabase
        .from('client_profiles')
        .upsert({
          user_id:             finalUserId, 
          display_name:        displayName,
          company_name:        (company_name || 'Individual').trim().slice(0, 100),
          industry:            finalIndustry,
          company_size:        finalSize,
          tagline:             userFields.tagline ? userFields.tagline.trim().slice(0, 250) : null,
          position_in_company: (userFields.primary_profession || 'Founder').trim().slice(0, 100),
          location:            'Remote',
          timezone:            'Asia/Kolkata',
          profile_visibility:  'developers_only',
          updated_at:          new Date().toISOString()
        }, { onConflict: 'user_id' })

      if (profileErr) {
        console.error('[Onboarding] Profile creation failed:', profileErr)
        return Response.json({
          error: 'Profile setup failed.',
          message: profileErr.message,
          code: profileErr.code
        }, { status: 500 })
      }
    }

    // STEP 3: Finalize user record
    const { error: userUpdateErr } = await supabase
      .from('users')
      .update({
        full_name:          userFields.full_name,
        username:           userFields.username,
        primary_profession: (userFields as any).primary_profession || null,
        tagline:            userFields.tagline || null,
        about:              userFields.about || null,
        current_status:     userFields.current_status || 'open',
        primary_domain:     (userFields as any).primary_domain || null,
        avatar_url:         clerkUser.imageUrl,
        email:              primaryEmail,
        user_role:          user_role,
        role_selected_at:   new Date().toISOString(),
        role_locked:        true,
        onboarding_done:    true,
      })
      .eq('id', finalUserId)

    if (userUpdateErr) {
      console.error('[Onboarding] Final update failed:', userUpdateErr)
      return Response.json({
        error: 'Failed to finalize your profile.',
        message: userUpdateErr.message,
        code: userUpdateErr.code,
        details: userUpdateErr.details,
        hint: userUpdateErr.hint
      }, { status: 500 })
    }

    // STEP 4: Stamp role into Clerk publicMetadata (server-trusted source of truth for middleware)
    //
    // WHY: The middleware must enforce role-based page access (client-portal, client-reach)
    // WITHOUT making a DB call on every request. publicMetadata is set server-side only
    // and is available in middleware via auth().sessionClaims — zero extra latency.
    //
    // SECURITY: publicMetadata can ONLY be written by the backend (clerkClient). The
    // browser cannot forge or modify it. This is the correct server-authoritative approach.
    try {
      const clerk = await clerkClient()
      await clerk.users.updateUserMetadata(clerkId, {
        publicMetadata: {
          role: user_role,           // 'developer' | 'client'
          onboarding_done: true,
        },
      })
    } catch (metaErr) {
      // Non-fatal — DB is the source of truth. Middleware will fall back gracefully.
      console.error('[Onboarding] Failed to stamp Clerk publicMetadata (non-fatal):', metaErr)
    }

    // STEP 5: Secondary table initialization
    await supabase
      .from('platform_settings')
      .upsert({ user_id: finalUserId }, { onConflict: 'user_id', ignoreDuplicates: true })

    // STEP 5: Fetch full profile to return to client
    const { data: fullProfile } = await supabase
      .from('users')
      .select(`
        *,
        user_skills(*),
        user_tech_stack(*),
        user_experience(*),
        user_education(*),
        user_certificates(*),
        open_source_contributions(*),
        platform_settings(*)
      `)
      .eq('id', finalUserId)
      .single()

    console.log(`[Onboarding] Complete for ${finalUserId} (${user_role})`)

    return Response.json({
      success: true,
      user: fullProfile,
      user_role
    })
  } catch (err: any) {
    console.error('[Onboarding] Fatal error:', err)
    return Response.json({
      error: 'An unexpected error occurred.',
      message: err.message
    }, { status: 500 })
  }
}
