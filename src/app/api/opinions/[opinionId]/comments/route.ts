import { NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse, checkOnboarding } from '@/lib/auth'

export async function GET(req: Request, { params }: { params: Promise<{ opinionId: string }> }) {
  try {
    const { userId } = await auth()
    const resolvedParams = await params
    const opinionId = resolvedParams.opinionId

    const supabase = await createAdminClient()
    const { data: comments, error } = await supabase
      .from('opinion_comments')
      .select(`
        *,
        user:users!user_id(id, full_name, username, avatar_url, clerk_id, tagline, subscription_tier, user_role, is_verified)
      `)
      .eq('opinion_id', opinionId)
      .order('created_at', { ascending: true })

    if (error) throw error

    let userCommentLikes = new Set<string>()
    if (userId) {
       const { data: dbUser } = await supabase.from('users').select('id').eq('clerk_id', userId).single()
       if (dbUser && comments.length > 0) {
         const commentIds = comments.map(c => c.id)
         const { data: likes } = await supabase
           .from('opinion_comment_likes')
           .select('comment_id')
           .eq('user_id', dbUser.id)
           .in('comment_id', commentIds)
           
         if (likes) {
           userCommentLikes = new Set(likes.map(l => l.comment_id))
         }
       }
    }

    const payload = comments.map(c => {
      const user = Array.isArray(c.user) ? c.user[0] : c.user
      return {
        ...c,
        user,
        user_liked: userCommentLikes.has(c.id)
      }
    })

    return NextResponse.json(payload)
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ opinionId: string }> }) {
  try {
    const { userId } = await auth()
    if (!userId) return unauthorizedResponse()

    // ── Onboarding Check ──────────────────────────────────────────────────
    const onboardingResp = await checkOnboarding(userId)
    if (onboardingResp) return onboardingResp

    const resolvedParams = await params
    const opinionId = resolvedParams.opinionId
    const { body, parent_id } = await req.json()

    if (!body || body.trim() === '') {
      return NextResponse.json({ error: 'Comment body is required' }, { status: 400 })
    }

    const supabase = await createAdminClient()
    const { data: dbUser } = await supabase.from('users').select('id, full_name, avatar_url').eq('clerk_id', userId).single()
    if (!dbUser) return NextResponse.json({ error: 'User not found' }, { status: 404 })

    const { data: comment, error } = await supabase
      .from('opinion_comments')
      .insert({
        opinion_id: opinionId,
        user_id: dbUser.id,
        body,
        parent_id: parent_id || null
      })
      .select(`
        *,
        user:users!user_id(id, full_name, username, avatar_url, clerk_id, tagline, subscription_tier, user_role, is_verified)
      `)
      .single()

    if (error) throw error

    if (!parent_id) {
       const { data: opinionOwner } = await supabase.from('opinions').select('user_id, title').eq('id', opinionId).single()
       if (opinionOwner && opinionOwner.user_id !== dbUser.id) {
         // Check for existing unread notification to prevent spam
         const { data: existingNotif } = await supabase
           .from('notifications')
           .select('id')
           .eq('user_id', opinionOwner.user_id)
           .eq('sender_id', dbUser.id)
           .eq('type', 'opinion_commented')
           .eq('reference_id', opinionId)
           .eq('is_read', false)
           .maybeSingle()
           
         if (!existingNotif) {
           await supabase.from('notifications').insert({
              user_id: opinionOwner.user_id,
              sender_id: dbUser.id, // [STABILITY] Explicit sender ID
              type: 'opinion_commented',
              reference_id: opinionId,
              reference_type: 'opinion',
              message: `${dbUser.full_name || 'Someone'} has commented on your opinion "${opinionOwner.title || 'post'}"`,
              action_data: {
                comment_id: comment.id,
                sender_id: dbUser.id,
                sender_name: dbUser.full_name,
                sender_avatar: dbUser.avatar_url,
                comment_body: body,
                opinion_title: opinionOwner.title || 'post'
              }
           })
         }
       }
    } else {
       const { data: parentCommentOwner } = await supabase.from('opinion_comments').select('user_id').eq('id', parent_id).single()
       const { data: opinionOwner } = await supabase.from('opinions').select('user_id, title').eq('id', opinionId).single()
       if (parentCommentOwner && parentCommentOwner.user_id !== dbUser.id && opinionOwner) {
         // Check for existing unread notification to prevent spam
         const { data: existingNotif } = await supabase
           .from('notifications')
           .select('id')
           .eq('user_id', parentCommentOwner.user_id)
           .eq('sender_id', dbUser.id)
           .eq('type', 'comment_replied')
           .eq('reference_id', opinionId)
           .eq('is_read', false)
           .maybeSingle()

         if (!existingNotif) {
           await supabase.from('notifications').insert({
              user_id: parentCommentOwner.user_id,
              sender_id: dbUser.id, // [STABILITY] Explicit sender ID
              type: 'comment_replied',
              reference_id: opinionId,
              reference_type: 'opinion',
              message: `${dbUser.full_name || 'Someone'} has replied to your comment on "${opinionOwner.title || 'post'}"`,
              action_data: {
                comment_id: comment.id,
                sender_id: dbUser.id,
                sender_name: dbUser.full_name,
                sender_avatar: dbUser.avatar_url,
                comment_body: body
              }
           })
         }
       }
    }

    // ── Update denormalized comment_count on opinions table (Force sync for accuracy) ──
    const { count: actualCommentCount } = await supabase
      .from('opinion_comments')
      .select('*', { count: 'exact', head: true })
      .eq('opinion_id', opinionId)
      
    await supabase
      .from('opinions')
      .update({ comment_count: actualCommentCount || 0 })
      .eq('id', opinionId)

    const user = Array.isArray(comment.user) ? comment.user[0] : comment.user
    return NextResponse.json({ ...comment, user, user_liked: false })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
