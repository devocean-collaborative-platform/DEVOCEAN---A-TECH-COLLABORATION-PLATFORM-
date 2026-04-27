import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// ────────────────────────────────────────────────────────────────────────────
// POST /api/users/[userId]/follow  →  Follow a developer
// DELETE /api/users/[userId]/follow →  Unfollow a developer
//
// Auth: Clerk session (server-side).  DB writes: service-role (bypasses RLS).
// This sidesteps the Supabase JWT gap that causes the RLS 42501 error when
// the browser anon client tries to INSERT directly with no Supabase JWT.
// ────────────────────────────────────────────────────────────────────────────

interface RouteParams {
  params: Promise<{ userId: string }>
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { userId: currentClerkId } = await auth()
    if (!currentClerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { userId: targetClerkId } = await params

    if (!targetClerkId) {
      return NextResponse.json({ error: 'Target user ID is required' }, { status: 400 })
    }

    if (currentClerkId === targetClerkId) {
      return NextResponse.json({ error: 'You cannot follow yourself' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // Verify target user exists
    const { data: targetUser, error: targetError } = await supabase
      .from('users')
      .select('clerk_id')
      .eq('clerk_id', targetClerkId)
      .single()

    if (targetError || !targetUser) {
      return NextResponse.json({ error: 'Target user not found' }, { status: 404 })
    }

    // Check if already following (idempotent guard)
    const { data: existing } = await supabase
      .from('user_follows' as any)
      .select('id')
      .eq('follower_id', currentClerkId)
      .eq('following_id', targetClerkId)
      .maybeSingle()

    if (existing) {
      return NextResponse.json({ message: 'Already following', alreadyFollowing: true }, { status: 200 })
    }

    // Insert follow record — admin client bypasses RLS
    const { error: insertError } = await supabase
      .from('user_follows' as any)
      .insert({
        follower_id: currentClerkId,
        following_id: targetClerkId,
      })

    if (insertError) {
      console.error('[follow] insert error:', insertError)
      return NextResponse.json({ error: 'Failed to follow user', details: insertError.message }, { status: 500 })
    }

    return NextResponse.json({ message: 'Followed successfully' }, { status: 201 })
  } catch (err: any) {
    console.error('[follow] unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const { userId: currentClerkId } = await auth()
    if (!currentClerkId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { userId: targetClerkId } = await params

    if (!targetClerkId) {
      return NextResponse.json({ error: 'Target user ID is required' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // Delete follow record — admin client bypasses RLS
    const { error: deleteError } = await supabase
      .from('user_follows' as any)
      .delete()
      .eq('follower_id', currentClerkId)
      .eq('following_id', targetClerkId)

    if (deleteError) {
      console.error('[unfollow] delete error:', deleteError)
      return NextResponse.json({ error: 'Failed to unfollow user', details: deleteError.message }, { status: 500 })
    }

    return NextResponse.json({ message: 'Unfollowed successfully' }, { status: 200 })
  } catch (err: any) {
    console.error('[unfollow] unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
