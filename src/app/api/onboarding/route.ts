import { auth, currentUser } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'

const onboardingSchema = z.object({
  full_name:          z.string().min(2).max(60),
  username:           z.string().min(3).max(30).regex(/^[a-z0-9_-]+$/, 'Only lowercase, numbers, _ or -'),
  current_status:     z.enum(['open', 'in_team', 'busy']),
  user_role:          z.enum(['developer', 'client']),
  primary_domain:     z.string().min(1),
  primary_profession: z.string().min(1),
  tagline:            z.string().max(120).optional(),
  about:              z.string().max(500).optional(),
  discovered_via:     z.enum(['friend','social_media','search','reddit','youtube','other']).optional(),
})

// POST /api/onboarding — submit onboarding data, mark onboarding_done = true
export async function POST(request: Request) {
  const { userId: clerkId } = await auth()
  const clerkUser = await currentUser()
  if (!clerkId || !clerkUser) return unauthorizedResponse()

  const body = await request.json()
  
  // Auto-normalize username to lowercase before validation
  if (body && typeof body.username === 'string') {
    body.username = body.username.toLowerCase().trim()
  }

  const parsed = onboardingSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json({ 
      error: 'Validation failed', 
      message: 'Please check the highlighted fields.',
      issues: parsed.error.flatten().fieldErrors 
    }, { status: 400 })
  }

  let dbUserId = await getSupabaseUserId(clerkId)
  const supabase = await createAdminClient()

  // Check if username is already taken (by someone else)
  let usernameQuery = supabase.from('users').select('id').eq('username', parsed.data.username)
  if (dbUserId) {
    usernameQuery = usernameQuery.neq('id', dbUserId)
  }
  const { data: existingUser } = await usernameQuery.single()

  if (existingUser) {
    return Response.json({ error: 'Username is already taken' }, { status: 409 })
  }

  const { discovered_via, ...profileFields } = parsed.data

  if (!dbUserId) {
    // WEBHOOK FALLBACK: Insert the user if they somehow skipped the webhook
    const primaryEmail = clerkUser.emailAddresses.find(e => e.id === clerkUser.primaryEmailAddressId)?.emailAddress || ''
    
    // First insert the user
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert({
        clerk_id: clerkId,
        email: primaryEmail,
        avatar_url: clerkUser.imageUrl,
        ...profileFields,
        onboarding_done: true,
      })
      .select('*')
      .single()

    if (insertError) return Response.json({ error: insertError.message }, { status: 500 })

    // Also insert platform_settings as webhook does
    await supabase.from('platform_settings').insert({ user_id: newUser.id })

    return Response.json({ user: newUser, onboarding_done: true }, { status: 200 })
  } else {
    // Default flow: webhook created the row, we just update it
    const { data: updatedUser, error } = await supabase
      .from('users')
      .update({
        ...profileFields,
        onboarding_done: true,
      })
      .eq('id', dbUserId)
      .select('*')
      .single()

    if (error) {
      return Response.json({ error: error.message }, { status: 500 })
    }

    return Response.json({ user: updatedUser, onboarding_done: true }, { status: 200 })
  }
}

