"use server"

import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId } from '@/lib/auth'
import { revalidatePath } from 'next/cache'

export async function getClientSavedDevelopers() {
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
        created_at,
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
    return { data: data || [] }
  } catch (err) {
    console.error('[client-saved-developers] getClientSavedDevelopers error:', err)
    return { error: 'Failed to fetch saved developers', data: [] }
  }
}

export async function clientSaveDeveloper(developerId: string, reason: string) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return { error: 'Unauthorized' }

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return { error: 'User not found' }

    const supabase = await createAdminClient()
    const { error } = await supabase
      .from('saved_profiles')
      .upsert({
        user_id: supabaseUserId,
        saved_id: developerId,
        reason: reason || null,
      }, { onConflict: 'user_id,saved_id' })

    if (error) throw error
    revalidatePath('/client-portal/settings')
    return { success: true }
  } catch (err) {
    console.error('[client-saved-developers] clientSaveDeveloper error:', err)
    return { error: 'Failed to save developer' }
  }
}

export async function clientUnsaveDeveloper(developerId: string) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return { error: 'Unauthorized' }

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return { error: 'User not found' }

    const supabase = await createAdminClient()
    const { error } = await supabase
      .from('saved_profiles')
      .delete()
      .eq('user_id', supabaseUserId)
      .eq('saved_id', developerId)

    if (error) throw error
    revalidatePath('/client-portal/settings')
    return { success: true }
  } catch (err) {
    console.error('[client-saved-developers] clientUnsaveDeveloper error:', err)
    return { error: 'Failed to unsave developer' }
  }
}
