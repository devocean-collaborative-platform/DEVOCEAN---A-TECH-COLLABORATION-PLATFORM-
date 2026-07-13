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
