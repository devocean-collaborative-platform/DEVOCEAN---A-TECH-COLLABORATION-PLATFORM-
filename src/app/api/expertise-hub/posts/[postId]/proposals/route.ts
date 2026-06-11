import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'

export async function GET(request: Request, context: any) {
  try {
    const { postId } = await Promise.resolve(context.params);

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const adminClient = await createAdminClient()

    // 1. Verify that the current user owns the post
    const { data: post, error: postError } = await (adminClient as any)
      .from('expertise_hub_posts')
      .select('owner_id')
      .eq('id', postId)
      .single()

    if (postError || !post) {
      return Response.json({ error: 'Post not found' }, { status: 404 })
    }

    if (post.owner_id !== supabaseUserId) {
      return Response.json({ error: 'Forbidden. You do not own this post.' }, { status: 403 })
    }

    // 2. Fetch all proposals for this post, including developer details and role details
    const { data: proposals, error: proposalsError } = await (adminClient as any)
      .from('expertise_hub_proposals')
      .select('*, developer:users!developer_id(id, full_name, avatar_url, primary_domain), role:expertise_hub_roles!role_id(id, role_title, status)')
      .eq('post_id', postId)
      .order('created_at', { ascending: false })

    if (proposalsError) {
      console.error('[hub/proposals/GET] error:', proposalsError)
      return Response.json({ error: 'Failed to fetch proposals' }, { status: 500 })
    }

    return Response.json({ proposals }, { status: 200 })
  } catch (err: any) {
    console.error('[hub/proposals/GET] Unexpected error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
