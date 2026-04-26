import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

/**
 * /profile — redirects to the current user's profile using their Supabase UUID.
 * The profile [userId] page queries by Supabase UUID, NOT Clerk ID.
 */
export default async function ProfileRedirect() {
  const { userId: clerkId } = await auth()

  if (!clerkId) {
    redirect('/sign-in')
  }

  const supabase = await createClient()

  // Look up the Supabase UUID for this Clerk user
  const { data: user } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', clerkId)
    .single()

  // If user hasn't completed onboarding yet, send them there
  if (!user) {
    redirect('/onboarding')
  }

  // Redirect to their profile using the Supabase UUID
  redirect(`/profile/${user.id}`)
}

