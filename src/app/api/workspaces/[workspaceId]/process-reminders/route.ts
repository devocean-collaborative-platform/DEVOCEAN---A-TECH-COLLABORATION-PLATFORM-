import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { processDueEventReminders } from '@/lib/events/processDueEventReminders'
import { NextRequest } from 'next/server'

type Params = { params: Promise<{ workspaceId: string }> }

export async function POST(_request: NextRequest, { params }: Params) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const adminClient = await createAdminClient()

    const { data: membership } = await adminClient
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)
      .eq('status', 'active')
      .maybeSingle()

    if (!membership) {
      return Response.json({ error: 'Forbidden' }, { status: 403 })
    }

    const sent = await processDueEventReminders(workspaceId)
    return Response.json({ success: true, sent })
  } catch (err: unknown) {
    console.error('[workspaces/process-reminders] Error:', err)
    const message = err instanceof Error ? err.message : 'Internal server error'
    return Response.json({ error: message }, { status: 500 })
  }
}
