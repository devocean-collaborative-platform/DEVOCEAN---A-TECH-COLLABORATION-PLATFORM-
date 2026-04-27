import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'
import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const ModerateSchema = z.object({
  review_id: z.string().uuid(),
  action: z.enum(['approve', 'reject', 'flag', 'feature']),
  admin_note: z.string().max(300).optional(),
})

const ACTION_TO_STATUS: Record<string, string> = {
  approve: 'approved',
  reject: 'rejected',
  flag: 'flagged',
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/reviews — List all reviews with user info
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const admin = await requireAdmin()
    const supabase = await getAdminSupabase()

    const url = request.nextUrl
    const status = url.searchParams.get('status')
    const page = Math.max(1, Number(url.searchParams.get('page') || 1))
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 20)))
    const sort = url.searchParams.get('sort') || 'created_at'
    const order = url.searchParams.get('order') === 'asc' ? true : false
    const offset = (page - 1) * limit

    // Build query — returns ALL columns including feedback_text for admins
    let query = supabase
      .from('platform_reviews')
      .select(`
        *,
        users!platform_reviews_user_id_fkey (
          full_name,
          avatar_url,
          primary_domain,
          user_role
        )
      `, { count: 'exact' })

    // Filter by status
    if (status && ['pending', 'approved', 'rejected', 'flagged'].includes(status)) {
      query = query.eq('status', status)
    }

    // Pagination + ordering
    query = query
      .order(sort as string, { ascending: order })
      .range(offset, offset + limit - 1)

    const { data: reviews, error, count } = await query

    if (error) {
      console.error('[admin/reviews GET] Query error:', error)
      return NextResponse.json({ error: 'Failed to fetch reviews' }, { status: 500 })
    }

    // Also fetch platform stats for the sidebar
    const { data: stats } = await supabase
      .from('platform_review_stats')
      .select('*')
      .limit(1)
      .single()

    return NextResponse.json({
      reviews: reviews ?? [],
      total: count ?? 0,
      page,
      limit,
      stats: stats ?? null,
    })

  } catch (err) {
    return handleAdminError(err)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/admin/reviews — Moderate a review (approve/reject/flag/feature)
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const admin = await requireAdmin()
    const supabase = await getAdminSupabase()

    // Validate body
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = ModerateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      )
    }

    const { review_id, action, admin_note } = parsed.data

    // Fetch the review to verify it exists + check self-approval
    const { data: review, error: fetchError } = await supabase
      .from('platform_reviews')
      .select('id, user_id, status')
      .eq('id', review_id)
      .single()

    if (fetchError || !review) {
      return NextResponse.json({ error: 'Review not found' }, { status: 404 })
    }

    // Prevent self-approval
    if (action === 'approve' && review.user_id === admin.supabaseUserId) {
      return NextResponse.json(
        { error: 'Cannot approve your own review' },
        { status: 403 }
      )
    }

    // Build update payload
    const updates: Record<string, unknown> = {
      reviewed_by: admin.supabaseUserId,
      reviewed_at: new Date().toISOString(),
    }

    if (admin_note) {
      updates.admin_note = admin_note
    }

    if (action === 'feature') {
      // Feature toggles is_featured without changing status
      updates.is_featured = true
      // Also auto-approve if still pending
      if (review.status !== 'approved') {
        updates.status = 'approved'
      }
    } else {
      updates.status = ACTION_TO_STATUS[action]
    }

    const { error: updateError } = await supabase
      .from('platform_reviews')
      .update(updates)
      .eq('id', review_id)

    if (updateError) {
      console.error('[admin/reviews PATCH] Update error:', updateError)
      return NextResponse.json({ error: 'Failed to moderate review' }, { status: 500 })
    }

    // Triggers fn_update_review_stats and fn_log_review_status_change fire automatically

    return NextResponse.json({ success: true, action, review_id })

  } catch (err) {
    return handleAdminError(err)
  }
}

