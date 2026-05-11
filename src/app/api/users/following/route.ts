import { createAdminClient } from '@/lib/supabase/server'
import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = await createAdminClient()

    // 1. Get the Supabase UUID for this Clerk user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      console.error('[API Following] User not found:', userError)
      return NextResponse.json({ followings: [] })
    }

    const supabaseId = user.id

    // 2. Fetch all followings for this user
    // We check both Clerk ID and UUID as follower_id
    const { data: follows, error: followError } = await supabase
      .from('user_follows')
      .select('following_id')
      .or(`follower_id.eq.${clerkId},follower_id.eq.${supabaseId}`)

    if (followError) {
      console.error('[API Following] Follow query error:', followError)
      return NextResponse.json({ error: 'Failed to fetch followings' }, { status: 500 })
    }

    if (!follows || follows.length === 0) {
      return NextResponse.json({ followings: [] })
    }

    const followingIds = follows.map(f => f.following_id)

    // 3. Fetch full profiles for these users
    // followingIds might be a mix of Clerk IDs and UUIDs
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const uuids = followingIds.filter(id => uuidRegex.test(id));
    const clerkIds = followingIds.filter(id => !uuidRegex.test(id));

    let allUsers: any[] = []

    if (clerkIds.length > 0) {
      const { data: cUsers } = await supabase
        .from('users')
        .select('id, clerk_id, user_role, full_name, avatar_url, primary_profession, tagline, client_profiles(position_in_company)')
        .in('clerk_id', clerkIds)
      if (cUsers) allUsers = [...allUsers, ...cUsers]
    }

    if (uuids.length > 0) {
      const { data: uUsers } = await supabase
        .from('users')
        .select('id, clerk_id, user_role, full_name, avatar_url, primary_profession, tagline, client_profiles(position_in_company)')
        .in('id', uuids)
      if (uUsers) {
        const existingIds = new Set(allUsers.map(u => u.id))
        const newUsers = uUsers.filter(u => !existingIds.has(u.id))
        allUsers = [...allUsers, ...newUsers]
      }
    }

    return NextResponse.json({ followings: allUsers })
  } catch (err) {
    console.error('[API Following] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
