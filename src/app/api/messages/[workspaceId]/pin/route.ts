import { auth } from '@clerk/nextjs/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import type { NextRequest } from 'next/server'

export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params
    const { messageId, isPinned } = await request.json()

    if (!workspaceId || !messageId) {
      return Response.json({ error: 'workspaceId and messageId are required' }, { status: 400 })
    }

    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const adminClient = await createAdminClient()
    
    // Check if the user has permission (must be the one who pinned it if unpinning, or any member if pinning)
    // For simplicity, we just toggle is_pinned on the message.
    
    // Check membership
    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .in('status', ['active', 'joined'])
      .maybeSingle()

    const { data: wsData } = await adminClient
      .from('workspaces')
      .select('created_by')
      .eq('id', workspaceId)
      .maybeSingle()

    const isAuthorized = membership || wsData?.created_by === supabaseUserId
    
    if (!isAuthorized) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Update the message
    const { data, error } = await adminClient
      .from('messages')
      .update({ is_pinned: isPinned, pinned_by: isPinned ? supabaseUserId : null })
      .eq('id', messageId)
      .eq('workspace_id', workspaceId)
      .select()
      .single()

    if (error) {
      console.error('[pinMessage] error:', error)
      return Response.json({ error: 'Failed to update message' }, { status: 500 })
    }

    return Response.json({ success: true, data })

  } catch (err) {
    console.error('[pinMessage] Unexpected POST error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
