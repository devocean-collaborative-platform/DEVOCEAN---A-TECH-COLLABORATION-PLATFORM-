import { auth, currentUser } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/types'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type AuthenticatedUser = {
  clerkId:      string
  supabaseId:   string
  email:        string
  fullName:     string
}

// ─────────────────────────────────────────────────────────────────────────────
// getCurrentUserId()
// Resolves the current Clerk session's clerk_id → Supabase UUID.
// Returns null if unauthenticated or user row doesn't exist yet.
// ─────────────────────────────────────────────────────────────────────────────

export async function getCurrentUserId(): Promise<string | null> {
  const { userId: clerkId } = await auth()
  if (!clerkId) return null

  // Use admin client to bypass RLS — resolving an ID is a trusted operation
  const supabase = await createAdminClient()

  const { data, error } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .single()

  if (error || !data) return null
  return data.id
}

// ─────────────────────────────────────────────────────────────────────────────
// requireAuth()
// Returns { clerkId, supabaseId, email, fullName } or redirects to /sign-in.
// Use in Server Components and Server Actions that must be authenticated.
// ─────────────────────────────────────────────────────────────────────────────

export async function requireAuth(): Promise<AuthenticatedUser> {
  const clerk = await currentUser()

  if (!clerk) {
    redirect('/sign-in')
  }

  const supabase = await createAdminClient()

  const { data, error } = await supabase
    .from('users')
    .select('id, email, full_name')
    .eq('clerk_id', clerk.id)
    .single()

  if (error || !data) {
    // User is authenticated in Clerk but not yet in DB (race condition on sign-up)
    redirect('/sign-in')
  }

  return {
    clerkId:    clerk.id,
    supabaseId: data.id,
    email:      data.email,
    fullName:   data.full_name,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// getSupabaseClient()
// Returns an authenticated Supabase browser-side client scoped to the
// current user session (respects RLS). For API routes and Server Components.
// Pass useAdmin=true to get the service role client (bypasses RLS).
// ─────────────────────────────────────────────────────────────────────────────

export async function getSupabaseClient(
  useAdmin = false
): Promise<SupabaseClient<Database>> {
  return useAdmin ? createAdminClient() : createClient()
}

// ─────────────────────────────────────────────────────────────────────────────
// getClerkIdOrThrow()
// Lightweight auth check for Route Handlers — no DB call.
// Returns the Clerk userId string or throws a Response with 401.
// ─────────────────────────────────────────────────────────────────────────────

export async function getClerkIdOrThrow(): Promise<string> {
  const { userId } = await auth()
  if (!userId) {
    throw Response.json(
      { error: 'Unauthorized', message: 'You must be signed in.' },
      { status: 401 }
    )
  }
  return userId
}

