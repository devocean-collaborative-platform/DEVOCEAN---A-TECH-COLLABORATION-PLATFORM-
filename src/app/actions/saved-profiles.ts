"use server"

import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId } from '@/lib/auth'

export async function getSavedProfiles() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) throw new Error('Unauthorized')

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) throw new Error('User not found')

    const supabase = await createAdminClient()
    const { data, error } = await supabase
      .from('saved_profiles')
      .select(`
        id,
        reason,
        saved_user:users!saved_profiles_saved_id_fkey (
          id,
          full_name,
          username,
          primary_profession,
          avatar_url
        )
      `)
      .eq('user_id', supabaseUserId)
      .order('created_at', { ascending: false })

    if (error) throw error
    return { data }
  } catch (err) {
    console.error('[server action] getSavedProfiles error:', err)
    return { error: 'Failed to fetch saved profiles' }
  }
}

