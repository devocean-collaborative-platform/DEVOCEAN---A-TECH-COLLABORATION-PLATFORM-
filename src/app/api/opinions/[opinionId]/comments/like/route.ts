import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'

export async function POST(req: Request, { params }: { params: Promise<{ opinionId: string }> }) {
  try {
    const { userId } = await auth()
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { comment_id } = await req.json()
    if (!comment_id) return NextResponse.json({ error: 'Missing comment_id' }, { status: 400 })

    const resolvedParams = await params
    const opinionId = resolvedParams.opinionId

    const supabase = await createAdminClient()

    const { data: dbUser } = await supabase.from('users').select('id, full_name').eq('clerk_id', userId).single()
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    const { data: existingLike } = await supabase
      .from('opinion_comment_likes')
      .select('id')
      .eq('user_id', dbUser.id)
      .eq('comment_id', comment_id)
      .single()

    if (existingLike) {
      // Unlike
      const { error: deleteError } = await supabase.from('opinion_comment_likes').delete().eq('id', existingLike.id)
      if (deleteError) throw deleteError
      return NextResponse.json({ liked: false })
    } else {
      // Like
      const { error: insertError } = await supabase.from('opinion_comment_likes').insert({
        user_id: dbUser.id,
        comment_id: comment_id
      })
      if (insertError) throw insertError

      const { data: commentOwner } = await supabase.from('opinion_comments').select('user_id').eq('id', comment_id).single()
      if (commentOwner && commentOwner.user_id !== dbUser.id) {
         await supabase.from('notifications').insert({
            user_id: commentOwner.user_id,
            sender_id: dbUser.id,
            type: 'comment_liked',
            reference_id: opinionId,
            reference_type: 'opinion',
            message: `${dbUser.full_name || 'Someone'} liked your comment`
         })
      }

      return NextResponse.json({ liked: true })
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
