/**
 * GET /api/users/[userId]/reviews
 * Returns collaboration reviews for a user with fully resolved reviewer info.
 * Uses adminClient to bypass RLS restrictions on the users table so reviewer
 * names are always correctly resolved (fixes the "Anonymous Developer" bug).
 */

import { NextRequest } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { userId: clerkId } = await auth()
  if (!clerkId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { userId } = await params
  const adminClient = await createAdminClient()

  // 1. Fetch raw reviews
  const { data: rawReviews, error } = await adminClient
    .from('collaboration_reviews')
    .select('*')
    .eq('reviewed_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('[reviews] fetch error:', error)
    return Response.json({ error: 'Failed to fetch reviews' }, { status: 500 })
  }

  if (!rawReviews || rawReviews.length === 0) {
    return Response.json({ reviews: [], avgRating: 0 })
  }

  // 2. Resolve reviewer details with admin client (bypasses RLS)
  const reviewerIds = [...new Set(rawReviews.map(r => r.reviewer_id as string))]
  const uuidReviewers = reviewerIds.filter(id =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  )
  const clerkReviewers = reviewerIds.filter(id => id.startsWith('user_'))

  let reviewerUsers: any[] = []
  if (uuidReviewers.length > 0) {
    const { data } = await adminClient
      .from('users')
      .select('id, clerk_id, full_name, avatar_url, username')
      .in('id', uuidReviewers)
    if (data) reviewerUsers = [...reviewerUsers, ...data]
  }
  if (clerkReviewers.length > 0) {
    const { data } = await adminClient
      .from('users')
      .select('id, clerk_id, full_name, avatar_url, username')
      .in('clerk_id', clerkReviewers)
    if (data) reviewerUsers = [...reviewerUsers, ...data]
  }

  // 3. Map reviews with resolved reviewer info
  const reviews = rawReviews.map((r: any) => {
    const reviewer = reviewerUsers.find(
      u => u.id === r.reviewer_id || u.clerk_id === r.reviewer_id
    )
    return {
      id: r.id,
      overall_rating: r.overall_rating,
      communication: r.communication,
      reliability: r.reliability,
      technical_skill: r.technical_skill,
      teamwork: r.teamwork,
      transparency: r.transparency,
      comment: r.comment,
      created_at: r.created_at,
      reviewer_id: r.reviewer_id,
      reviewer: {
        id: reviewer?.id || r.reviewer_id,
        full_name: reviewer?.full_name || reviewer?.username || 'Developer',
        avatar_url: reviewer?.avatar_url || null,
        primary_domain: reviewer?.primary_domain || null
      }
    }
  })

  const avgRating =
    reviews.length > 0
      ? reviews.reduce((acc, r) => acc + (r.overall_rating || 0), 0) / reviews.length
      : 0

  return Response.json({ reviews, avgRating })
}
