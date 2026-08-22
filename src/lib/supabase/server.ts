import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { auth } from '@clerk/nextjs/server'
import type { Database } from '@/lib/supabase/types'

/**
 * Server-side Supabase client.
 * Use this in Server Components, Server Actions, and Route Handlers.
 * Reads and writes cookies to maintain the user session server-side.
 */
export async function createClient() {
  const cookieStore = await cookies()
  
  let supabaseToken: string | null = null
  try {
    const { getToken } = await auth()
    supabaseToken = await getToken({ template: 'supabase' })
  } catch (e) {
    // Not authenticated or token fetch failed — fallback to anon
  }

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dummy.supabase.co',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'dummy_anon_key',
    {
      global: {
        headers: supabaseToken ? { Authorization: `Bearer ${supabaseToken}` } : {},
      },
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: any[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // setAll is called from a Server Component
          }
        },
      },
    }
  )
}

/**
 * Service-role server client — bypasses RLS.
 * ONLY use in trusted server-side code (webhooks, admin routes).
 * Never expose the service role key to the browser.
 */
export async function createAdminClient() {
  // Service-role client doesn't need cookies for RLS bypass
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dummy.supabase.co',
    process.env.SUPABASE_SERVICE_ROLE_KEY || 'dummy_service_key',
    {
      cookies: {
        getAll() { return [] },
        setAll() {}
      }
    }
  )
}


