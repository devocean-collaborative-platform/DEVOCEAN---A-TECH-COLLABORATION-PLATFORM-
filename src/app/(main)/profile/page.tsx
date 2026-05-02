import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

/**
 * /profile — redirects to the current user's profile using their Supabase UUID.
 * The profile [userId] page queries by Supabase UUID, NOT Clerk ID.
 */
export default async function ProfileRedirect() {
  const { userId: clerkId } = await auth()

  if (!clerkId) {
    redirect('/sign-in')
  }

  const supabase = await createAdminClient()

  // Look up the Supabase UUID and role for this Clerk user
  const { data: user } = await supabase
    .from('users')
    .select('id, user_role, onboarding_done')
    .eq('clerk_id', clerkId)
    .single()
  
  if (!user || !user.onboarding_done) {
    redirect('/onboarding')
  }

  // Redirect to their profile based on role
  if (user.user_role === 'client') {
    redirect(`/profile/client/${user.id}`)
  }
  
  redirect(`/profile/${user.id}`)
}
