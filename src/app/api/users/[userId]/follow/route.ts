import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// ────────────────────────────────────────────────────────────────────────────
// POST   /api/users/[userId]/follow  →  Follow a developer
// DELETE /api/users/[userId]/follow  →  Unfollow a developer
//
// [userId] = target user's Supabase UUID (profile.id).
//
// Auth flow:
//   1. Verify caller via Clerk session (server-side).
//   2. Resolve caller's clerk_id  → caller's Supabase row  → caller's clerk_id.
//   3. Resolve target UUID        → target's clerk_id.
//   4. Write follow record using clerk_ids (as the table schema requires).
//   5. All DB writes use service-role (bypasses RLS — no Supabase JWT needed).
// ────────────────────────────────────────────────────────────────────────────

interface RouteParams {
  params: Promise<{ userId: string }>
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    // 1. Verify caller identity via Clerk
    const { userId: callerClerkId } = await auth()
    if (!callerClerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { userId: targetSupabaseId } = await params

    if (!targetSupabaseId) {
      return NextResponse.json({ error: 'Target user ID is required' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // 2. Resolve target Supabase UUID → clerk_id
    const { data: targetUser, error: targetError } = await supabase
      .from('users')
      .select('id, clerk_id')
      .eq('id', targetSupabaseId)   // ← look up by UUID, not clerk_id
      .single()

    if (targetError || !targetUser) {
      console.error('[follow] target user lookup error:', targetError)
      return NextResponse.json({ error: 'Target user not found in database' }, { status: 404 })
    }

    const targetClerkId = targetUser.clerk_id

    // 3. Ensure CALLER exists in the users table (Foreign Key safety)
    const { data: callerUser, error: callerError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', callerClerkId)
      .single()

    if (callerError || !callerUser) {
      console.error('[follow] caller user lookup error (sync issue?):', callerError)
      return NextResponse.json({ 
        error: 'Your profile is not yet synced. Please try again in a moment.',
        details: 'Caller not found in users table' 
      }, { status: 400 })
    }

    // 4. Prevent self-follow
    if (callerClerkId === targetClerkId) {
      return NextResponse.json({ error: 'You cannot follow yourself' }, { status: 400 })
    }

    // 5. Idempotency guard — already following?
    const { data: existing } = await supabase
      .from('user_follows' as any)
      .select('id')
      .eq('follower_id', callerClerkId)
      .eq('following_id', targetClerkId)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({ message: 'Already following', alreadyFollowing: true }, { status: 200 })
    }

    // 5. Insert follow record (clerk_ids, as the schema requires)
    const { error: insertError } = await supabase
      .from('user_follows' as any)
      .insert({
        follower_id: callerClerkId,
        following_id: targetClerkId,
      })

    if (insertError) {
      console.error('[follow] insert error:', insertError)
      return NextResponse.json(
        { error: 'Failed to follow user', details: insertError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({ message: 'Followed successfully' }, { status: 201 })
  } catch (err: any) {
    console.error('[follow] unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    // 1. Verify caller identity via Clerk
    const { userId: callerClerkId } = await auth()
    if (!callerClerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { userId: targetSupabaseId } = await params

    if (!targetSupabaseId) {
      return NextResponse.json({ error: 'Target user ID is required' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // 2. Resolve target Supabase UUID → clerk_id
    const { data: targetUser, error: targetError } = await supabase
      .from('users')
      .select('clerk_id')
      .eq('id', targetSupabaseId)   // ← look up by UUID, not clerk_id
      .single()

    if (targetError || !targetUser) {
      console.error('[unfollow] target user lookup error:', targetError)
      return NextResponse.json({ error: 'Target user not found' }, { status: 404 })
    }

    const targetClerkId = targetUser.clerk_id

    // 3. Delete follow record
    const { error: deleteError } = await supabase
      .from('user_follows' as any)
      .delete()
      .eq('follower_id', callerClerkId)
      .eq('following_id', targetClerkId)

    if (deleteError) {
      console.error('[unfollow] delete error:', deleteError)
      return NextResponse.json(
        { error: 'Failed to unfollow user', details: deleteError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({ message: 'Unfollowed successfully' }, { status: 200 })
  } catch (err: any) {
    console.error('[unfollow] unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
