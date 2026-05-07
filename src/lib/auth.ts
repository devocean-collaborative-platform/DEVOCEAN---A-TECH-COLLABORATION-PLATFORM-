import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { Tables } from '@/lib/supabase/types'

export type CurrentUser = Tables<'users'>

/**
 * Returns the current user's Supabase row, or null if not authenticated.
 * Safe to call in Server Components and Route Handlers.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const { userId } = await auth()
  if (!userId) return null

  const adminClient = await createAdminClient()
  const { data, error } = await adminClient
    .from('users')
    .select('*')
    .eq('clerk_id', userId)
    .single()

  if (error || !data) return null
  return data
}


/**
 * Returns the current user or redirects to /sign-in.
 * Use in protected Server Components and Server Actions.
 */
export async function requireAuth(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/sign-in')
  return user
}

/**
 * Returns the clerk_id from the current session — lightweight, no DB call.
 * Use this when you only need to verify auth, not full user data.
 */
export async function getClerkId(): Promise<string | null> {
  const { userId } = await auth()
  return userId ?? null
}

/**
 * Resolves a Clerk userId to a Supabase UUID.
 * Used in Route Handlers where you need the DB user id for queries.
 */
export async function getSupabaseUserId(clerkId: string): Promise<string | null> {
  const supabase = await createAdminClient()
  const { data, error } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .single()
  
  if (error) {
    console.error(`[auth/getSupabaseUserId] Failed to resolve ID for Clerk user ${clerkId}:`, error.message)
    return null
  }
  
  return data?.id ?? null
}

/**
 * Returns a 401 JSON response — use in API route handlers.
 */
export function unauthorizedResponse() {
  return Response.json(
    { error: 'Unauthorized', message: 'You must be signed in.' },
    { status: 401 }
  )
}

/**
 * Checks if the user has completed onboarding.
 * Returns a 403 response if onboarding is not done.
 */
export async function checkOnboarding(clerkId: string) {
  const supabase = await createAdminClient()
  const { data, error } = await supabase
    .from('users')
    .select('onboarding_done')
    .eq('clerk_id', clerkId)
    .single()

  if (error || !data || !data.onboarding_done) {
    return Response.json(
      { error: 'GO TO PROFILE AND FILL INFO FIRST', message: 'Profile completion required.' },
      { status: 403 }
    )
  }
  return null
}

