import { SupabaseClient } from '@supabase/supabase-js'

interface RelinkResult {
  success: boolean
  error?: any
}

/**
 * Safely relinks a user's clerk_id to a new Clerk ID.
 * Since user_follows references users(clerk_id) without ON UPDATE CASCADE,
 * we temporarily fetch, delete, update, and re-insert those rows.
 * All other tables reference users(id) which is a UUID and remains unchanged,
 * so they do not need to be touched.
 */
export async function safeRelinkClerkId(
  supabase: SupabaseClient,
  userId: string,
  oldClerkId: string,
  newClerkId: string
): Promise<RelinkResult> {
  if (!oldClerkId || !newClerkId || oldClerkId === newClerkId) {
    return { success: true }
  }

  console.log(`[safeRelinkClerkId] Starting relink from old Clerk ID: ${oldClerkId} to new Clerk ID: ${newClerkId} for user ID: ${userId}`)

  try {
    // ─── 1. FETCH DEPENDENT FOLLOWS ──────────────────────────────────────────
    
    // a. user_follows (follower_id)
    const { data: followsAsFollower, error: err1 } = await supabase
      .from('user_follows')
      .select('*')
      .eq('follower_id', oldClerkId)
    if (err1) throw err1

    // b. user_follows (following_id)
    const { data: followsAsFollowing, error: err2 } = await supabase
      .from('user_follows')
      .select('*')
      .eq('following_id', oldClerkId)
    if (err2) throw err2

    console.log(`[safeRelinkClerkId] Fetched dependent follows: follower_rows=${followsAsFollower?.length ?? 0}, following_rows=${followsAsFollowing?.length ?? 0}`)

    // ─── 2. DELETE DEPENDENT FOLLOWS ─────────────────────────────────────────
    
    if (followsAsFollower && followsAsFollower.length > 0) {
      const { error } = await supabase.from('user_follows').delete().eq('follower_id', oldClerkId)
      if (error) throw error
    }

    if (followsAsFollowing && followsAsFollowing.length > 0) {
      const { error } = await supabase.from('user_follows').delete().eq('following_id', oldClerkId)
      if (error) throw error
    }

    console.log('[safeRelinkClerkId] Temporarily deleted dependent follows.')

    // ─── 3. UPDATE CLERK_ID IN USERS TABLE ───────────────────────────────────
    
    const { error: userUpdateErr } = await supabase
      .from('users')
      .update({ clerk_id: newClerkId })
      .eq('id', userId)

    if (userUpdateErr) throw userUpdateErr

    console.log(`[safeRelinkClerkId] Successfully updated clerk_id in users table to ${newClerkId}`)

    // ─── 4. RE-INSERT DEPENDENT FOLLOWS WITH NEW CLERK_ID ───────────────────
    
    if (followsAsFollower && followsAsFollower.length > 0) {
      const remapped = followsAsFollower.map(row => {
        const { id, ...rest } = row
        return { ...rest, follower_id: newClerkId }
      })
      const { error } = await supabase.from('user_follows').insert(remapped)
      if (error) throw error
    }

    if (followsAsFollowing && followsAsFollowing.length > 0) {
      const remapped = followsAsFollowing.map(row => {
        const { id, ...rest } = row
        return { ...rest, following_id: newClerkId }
      })
      const { error } = await supabase.from('user_follows').insert(remapped)
      if (error) throw error
    }

    console.log('[safeRelinkClerkId] Successfully restored all follows with new Clerk ID.')
    return { success: true }
  } catch (err: any) {
    console.error('[safeRelinkClerkId] Fatal error during relink operation:', err)
    return { success: false, error: err }
  }
}
