import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const { workspace_id, title, body } = await request.json()

    if (!workspace_id || !title) {
      return Response.json({ error: 'workspace_id and title are required' }, { status: 400 })
    }

    // 1. Resolve internal user ID
    const supabase = await createClient()
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // 2. Verify workspace membership (using admin client to bypass RLS for check)
    const adminClient = await createAdminClient()
    const { data: membership, error: memberError } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspace_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle()

    if (memberError || !membership) {
      return Response.json({ error: 'Unauthorized: You must be a member of this workspace' }, { status: 403 })
    }

    // 3. Create the thread
    const { data: thread, error: threadError } = await adminClient
      .from('discussion_threads')
      .insert({
        workspace_id,
        title,
        body: body || null,
        created_by: user.id,
      })
      .select('*')
      .single()

    if (threadError) {
      console.error('[threads/create] insert error:', threadError)
      return Response.json({ error: threadError.message }, { status: 500 })
    }

    return Response.json(thread, { status: 201 })
  } catch (error) {
    console.error('[threads/create] unexpected error:', error)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

