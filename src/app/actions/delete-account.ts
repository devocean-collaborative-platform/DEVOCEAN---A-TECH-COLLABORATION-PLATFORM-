'use server'

import { auth, clerkClient } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function deleteAccountAction() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      throw new Error('Unauthorized')
    }

    const supabaseAdmin = await createAdminClient()

    // 1. Get the internal user ID
    const { data: user, error: userError } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      console.error('User not found in database:', userError)
      throw new Error('User not found in database')
    }

    const userId = user.id
    const randomSuffix = Math.random().toString(36).substring(2, 10)
    const newUsername = `deleted_${randomSuffix}`

    // 2a. Delete dependent records that reference clerk_id or are purely personal
    // user_follows references clerk_id, so we must delete these before updating clerk_id
    await supabaseAdmin.from('user_follows').delete().eq('follower_id', clerkId)
    await supabaseAdmin.from('user_follows').delete().eq('following_id', clerkId)
    await supabaseAdmin.from('notifications').delete().eq('user_id', userId)

    // 2b. Anonymize the user record to preserve team messages/collaborations
    const { error: updateError } = await supabaseAdmin
      .from('users')
      .update({
        full_name: 'Former Member',
        username: newUsername,
        email: `${newUsername}@deleted.local`,
        avatar_url: null, // Will fallback to default in UI
        clerk_id: `deleted_${clerkId}`, // Break the link
        is_active: false,
        tagline: null,
        about: null,
        github_url: null,
        linkedin_url: null,
        portfolio_url: null,
        twitter_url: null,
        primary_domain: null,
        primary_profession: null
      })
      .eq('id', userId)

    if (updateError) {
      console.error('Failed to anonymize user:', updateError)
      throw new Error(`Failed to anonymize user: ${updateError.message} | ${updateError.details}`)
    }

    // 3. Delete personal data (cascades where applicable)
    
    // Delete projects
    await supabaseAdmin.from('projects').delete().eq('user_id', userId)
    
    // Delete opinions
    await supabaseAdmin.from('opinions').delete().eq('user_id', userId)
    
    // Delete skills, tech stack, experience, education, certificates, open source
    await supabaseAdmin.from('user_skills').delete().eq('user_id', userId)
    await supabaseAdmin.from('user_tech_stack').delete().eq('user_id', userId)
    await supabaseAdmin.from('user_experience').delete().eq('user_id', userId)
    await supabaseAdmin.from('user_education').delete().eq('user_id', userId)
    await supabaseAdmin.from('user_certificates').delete().eq('user_id', userId)
    await supabaseAdmin.from('open_source_contributions').delete().eq('user_id', userId)
    
    // Delete platform settings, saved profiles
    await supabaseAdmin.from('platform_settings').delete().eq('user_id', userId)
    await supabaseAdmin.from('saved_profiles').delete().eq('user_id', userId)
    
    // Note: We deliberately DO NOT delete from workspace_members, messages, thread_replies, collaboration_requests

    // 4. Delete the Clerk account permanently
    const client = await clerkClient()
    await client.users.deleteUser(clerkId)

    revalidatePath('/')
    
    return { success: true }
  } catch (error: any) {
    console.error('Delete account error:', error)
    return { success: false, error: error.message || 'An unexpected error occurred' }
  }
}
