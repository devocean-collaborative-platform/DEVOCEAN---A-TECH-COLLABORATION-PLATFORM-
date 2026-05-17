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
 * Checks if a user account is banned or suspended.
 * Returns a 403 response if so, null if the account is in good standing.
 *
 * Use this for routes that do NOT require onboarding (e.g. messages/send,
 * workspace actions) but still must block banned/suspended users.
 */
export async function checkAccountStatus(clerkId: string): Promise<Response | null> {
  const supabase = await createAdminClient()
  const { data, error } = await supabase
    .from('users')
    .select('is_banned, is_suspended')
    .eq('clerk_id', clerkId)
    .single()

  if (error || !data) {
    // Fail-safe: if we can't resolve the user, deny the action
    return Response.json(
      { error: 'Account not found', message: 'Your account could not be verified.' },
      { status: 403 }
    )
  }

  if (data.is_banned) {
    return Response.json(
      {
        error: 'Account banned',
        message: 'Your account has been permanently banned from this platform. Contact support if you believe this is a mistake.',
      },
      { status: 403 }
    )
  }

  if (data.is_suspended) {
    return Response.json(
      {
        error: 'Account suspended',
        message: 'Your account is currently suspended. Contact support for assistance.',
      },
      { status: 403 }
    )
  }

  return null
}

/**
 * Checks onboarding completion AND ban/suspended status in a single DB call.
 * Returns a 403 response if any check fails, null if all clear.
 *
 * This is the standard gate for ALL social write-path routes:
 * opinions, projects, likes, comments, follows, saves, etc.
 *
 * Check order (ban takes priority over onboarding):
 *   1. is_banned      → 403 "Account banned"
 *   2. is_suspended   → 403 "Account suspended"
 *   3. onboarding_done → 403 "Profile completion required"
 */
export async function checkOnboarding(clerkId: string): Promise<Response | null> {
  const supabase = await createAdminClient()
  const { data, error } = await supabase
    .from('users')
    .select('onboarding_done, is_banned, is_suspended')
    .eq('clerk_id', clerkId)
    .single()

  if (error || !data) {
    return Response.json(
      { error: 'Account not found', message: 'Your account could not be verified.' },
      { status: 403 }
    )
  }

  if (data.is_banned) {
    return Response.json(
      {
        error: 'Account banned',
        message: 'Your account has been permanently banned from this platform. Contact support if you believe this is a mistake.',
      },
      { status: 403 }
    )
  }

  if (data.is_suspended) {
    return Response.json(
      {
        error: 'Account suspended',
        message: 'Your account is currently suspended. Contact support for assistance.',
      },
      { status: 403 }
    )
  }

  if (!data.onboarding_done) {
    return Response.json(
      { error: 'GO TO PROFILE AND FILL INFO FIRST', message: 'Profile completion required.' },
      { status: 403 }
    )
  }

  return null
}
