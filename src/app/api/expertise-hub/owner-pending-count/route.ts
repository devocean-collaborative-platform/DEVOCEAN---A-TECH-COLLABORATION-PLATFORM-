import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/expertise-hub/owner-pending-count
//
// Returns the total number of 'PENDING' proposals across all posts owned by
// the authenticated user. Used to display a notification dot in the Navbar.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ count: 0 }, { status: 200 })
    }

    const adminClient = await createAdminClient()

    // ── Fetch Count ───────────────────────────────────────────────────────
    // Join expertise_hub_proposals with expertise_hub_posts to filter by owner_id
    const { count, error } = await adminClient
      .from('expertise_hub_proposals')
      .select('id, expertise_hub_posts!inner(owner_id)', { count: 'exact', head: true })
      .eq('status', 'PENDING')
      .eq('expertise_hub_posts.owner_id', supabaseUserId)

    if (error) {
      console.error('[hub/owner-pending-count] DB error:', error)
      return Response.json({ count: 0 }, { status: 200 }) // fail gracefully for UI polling
    }

    return Response.json({ count: count || 0 }, { status: 200 })
  } catch (err: any) {
    console.error('[hub/owner-pending-count] Unexpected error:', err)
    return Response.json({ count: 0 }, { status: 200 })
  }
}
