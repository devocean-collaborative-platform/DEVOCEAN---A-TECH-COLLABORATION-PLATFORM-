import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/server'

export async function POST(req: Request) {
  try {
    const user = await requireAuth()
    const { reviewId, workspaceId, text } = await req.json()

    if (!reviewId || !workspaceId || !text) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
    }

    const supabase = await createAdminClient()

    // Fetch review to check auth
    const { data: review, error: fetchError } = await supabase
      .from('code_review_requests')
      .select('reviewer_ids, requested_by')
      .eq('review_id', reviewId)
      .single()

    if (fetchError || !review) {
       return NextResponse.json({ error: 'Review not found' }, { status: 404 })
    }

    const isCreator = review.requested_by === user.id
    const isReviewer = Array.isArray(review.reviewer_ids) ? review.reviewer_ids.includes(user.id) : false

    const { data: member } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', user.id)
      .single()

    const isWorkspaceAdmin = member?.role === 'admin' || member?.role === 'owner'

    if (!isCreator && !isReviewer && !isWorkspaceAdmin) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    const { error } = await supabase.from('review_activity_log').insert({
      review_id: reviewId,
      workspace_id: workspaceId,
      user_id: user.id,
      action: 'comment',
      details: { text }
    })

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const reviewId = url.searchParams.get('reviewId')

    if (!reviewId) return NextResponse.json({ error: 'Missing reviewId' }, { status: 400 })

    const supabase = await createAdminClient()
    const { data, error } = await supabase
      .from('review_activity_log')
      .select('*')
      .eq('review_id', reviewId)
      .eq('action', 'comment')
      .order('timestamp', { ascending: true })

    if (error) throw error

    return NextResponse.json({ comments: data })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireAuth()
    const { searchParams } = new URL(req.url)
    const commentId = searchParams.get('commentId')

    if (!commentId) {
      return NextResponse.json({ error: 'Missing commentId' }, { status: 400 })
    }

    const supabase = await createAdminClient()
    
    // Check if user owns the comment or is an admin
    const { data: comment, error: fetchError } = await supabase
      .from('review_activity_log')
      .select('user_id, workspace_id')
      .eq('activity_id', commentId)
      .single()

    if (fetchError || !comment) {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 })
    }

    const { data: member } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', comment.workspace_id)
      .eq('user_id', user.id)
      .single()

    const isOwner = comment.user_id === user.id
    const isAdmin = member?.role === 'admin' || member?.role === 'owner'

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
    }

    const { error } = await supabase
      .from('review_activity_log')
      .delete()
      .eq('activity_id', commentId)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
