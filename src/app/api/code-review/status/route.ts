import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/server'

export async function GET(req: Request) {
  try {
    await requireAuth()
    
    const { searchParams } = new URL(req.url)
    const reviewId = searchParams.get('reviewId')

    if (!reviewId) {
      return NextResponse.json({ error: 'Missing reviewId' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    const { data: review, error } = await supabase
      .from('code_review_requests')
      .select('status, approval_status')
      .eq('review_id', reviewId)
      .single()

    if (error || !review) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }

    return NextResponse.json({ 
      status: review.status, 
      approval_status: review.approval_status 
    })
  } catch (error: any) {
    console.error('Code review status API error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

// POST /api/code-review/status - bulk fetch statuses for multiple review IDs
export async function POST(req: Request) {
  try {
    await requireAuth()
    const { reviewIds } = await req.json()
    if (!Array.isArray(reviewIds) || reviewIds.length === 0) {
      return NextResponse.json({ statuses: {} })
    }

    const supabase = await createAdminClient()
    const { data, error } = await supabase
      .from('code_review_requests')
      .select('review_id, status, approval_status')
      .in('review_id', reviewIds)

    if (error) throw error

    const statuses: Record<string, { status: string; approval_status: Record<string, string> }> = {}
    for (const row of data ?? []) {
      statuses[row.review_id] = { status: row.status, approval_status: row.approval_status || {} }
    }

    return NextResponse.json({ statuses })
  } catch (error: any) {
    console.error('Code review bulk status API error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
