import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/supabase/types'

/**
 * Browser (client-side) Supabase client.
 * Use this in Client Components ('use client').
 * Creates a new instance per call — safe because createBrowserClient
 * returns a singleton internally when called with the same config.
 */
let supabase: ReturnType<typeof createBrowserClient<Database>> | undefined

export function createClient() {
  if (supabase) return supabase

  supabase = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  
  return supabase
}
