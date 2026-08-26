import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse, getSupabaseUserId, checkAccountStatus } from '@/lib/auth'
import type { NextRequest } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    // Enforce account security verification for ban/suspension
    const accountStatusResponse = await checkAccountStatus(clerkId)
    if (accountStatusResponse) return accountStatusResponse

    const { workspace_id, title, body, tags } = await request.json()

    if (!workspace_id || !title?.trim() || title.trim().length > 180 || (body && String(body).length > 5000)) {
      return Response.json({ error: 'workspace_id and title are required' }, { status: 400 })
    }

    // 1. Resolve internal user ID using robust helper
    const supabaseUserId = await getSupabaseUserId(clerkId)

    if (!supabaseUserId) {
      console.error('[threads/create] Supabase User ID not found for clerkId:', clerkId)
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    // 2. Verify workspace membership (using admin client to bypass RLS for check)
    const adminClient = await createAdminClient()
    const { data: membership, error: memberError } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspace_id)
      .eq('user_id', supabaseUserId)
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
        title: title.trim(),
        body: body || null,
        created_by: supabaseUserId,
        tags: Array.isArray(tags) ? [...new Set(tags.filter((tag): tag is string => typeof tag === 'string').map(tag => tag.trim().slice(0, 32)).filter(Boolean))].slice(0, 8) : [],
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

