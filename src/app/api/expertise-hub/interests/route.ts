import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { postId } = await request.json()
    if (!postId) return Response.json({ error: 'Post ID is required' }, { status: 400 })

    const adminClient = await createAdminClient()

    // Check if interest exists
    const { data: existing } = await (adminClient as any)
      .from('expertise_hub_interests')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', supabaseUserId)
      .single()

    if (existing) {
      // Remove interest
      await (adminClient as any)
        .from('expertise_hub_interests')
        .delete()
        .eq('id', existing.id)
      
      return Response.json({ interested: false })
    } else {
      // Add interest
      await (adminClient as any)
        .from('expertise_hub_interests')
        .insert({ post_id: postId, user_id: supabaseUserId })

      return Response.json({ interested: true })
    }
  } catch (err: any) {
    console.error('[hub/interests] POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
