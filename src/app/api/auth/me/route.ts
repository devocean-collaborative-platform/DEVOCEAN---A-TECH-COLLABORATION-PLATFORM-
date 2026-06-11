import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * GET /api/auth/me
 * Returns the Supabase UUID for the currently signed-in Clerk user.
 * Used by client components that need the DB user ID for ownership checks.
 */
export async function GET() {
  try {
    const { userId: clerkId } = await auth()

    if (!clerkId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
    }

    const adminClient = await createAdminClient()
    const { data, error } = await adminClient
      .from('users')
      .select('id, full_name, avatar_url, username, user_role, is_verified')
      .eq('clerk_id', clerkId)
      .single()

    if (error || !data) {
      console.error('[auth/me] Failed to resolve user:', error?.message)
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    return NextResponse.json({
      supabaseId: data.id,
      fullName: data.full_name,
      avatarUrl: data.avatar_url,
      username: data.username,
      userRole: data.user_role,
      isVerified: data.is_verified,
    })
  } catch (err: any) {
    console.error('[auth/me] Unexpected error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
