import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function DELETE(req: Request, { params }: { params: Promise<{ commentId: string }> }) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { commentId } = await params
    const supabase = await createAdminClient()

    // 1. Resolve Supabase User
    const { data: user } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    // 2. Fetch comment to verify ownership and get opinion_id
    const { data: comment, error: fetchError } = await supabase
      .from('opinion_comments')
      .select('user_id, opinion_id')
      .eq('id', commentId)
      .single()

    if (fetchError || !comment) {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 })
    }

    // 3. Verify Ownership
    let isAuthorized = comment.user_id === user.id;

    if (!isAuthorized) {
      // Check if user is opinion owner
      const { data: opinion } = await supabase
        .from('opinions')
        .select('user_id')
        .eq('id', comment.opinion_id)
        .single();
      
      if (opinion && opinion.user_id === user.id) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      // Check if user is admin
      const { data: adminAccount } = await supabase
        .from('admin_accounts')
        .select('id')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .maybeSingle();

      if (adminAccount) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ error: 'Forbidden. You can only delete your own comments.' }, { status: 403 })
    }

    // 4. Delete the comment
    const { error: deleteError } = await supabase
      .from('opinion_comments')
      .delete()
      .eq('id', commentId)

    if (deleteError) throw deleteError

    // ── Update denormalized comment_count on opinions table (Force sync for accuracy) ──
    const { count: actualCommentCount } = await supabase
      .from('opinion_comments')
      .select('*', { count: 'exact', head: true })
      .eq('opinion_id', comment.opinion_id)
      
    await supabase
      .from('opinions')
      .update({ comment_count: actualCommentCount || 0 })
      .eq('id', comment.opinion_id)

    return NextResponse.json({ success: true, message: 'Comment deleted successfully' })
  } catch (error: any) {
    console.error('[comment_delete] Error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
