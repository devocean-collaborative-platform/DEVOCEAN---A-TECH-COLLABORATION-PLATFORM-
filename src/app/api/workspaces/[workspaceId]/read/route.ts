import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'

export const dynamic = 'force-dynamic'

/**
 * PATCH /api/workspaces/[workspaceId]/read
 * 
 * Marks all messages in the workspace as read for the current user.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    if (!workspaceId) return Response.json({ error: 'Workspace ID required' }, { status: 400 })

    const adminClient = await createAdminClient()

    const { error } = await adminClient
      .from('workspace_members')
      // @ts-ignore - column exists in DB
      .update({ last_read_at: new Date().toISOString() })
      .eq('workspace_id', workspaceId)
      .eq('user_id', supabaseUserId)

    if (error) {
      console.error('[workspace-read] Error updating last_read_at:', error)
      return Response.json({ error: error.message }, { status: 500 })
    }

    return Response.json({ success: true }, { status: 200 })
  } catch (err: any) {
    console.error('[workspace-read] Unexpected error:', err)
    return Response.json({ error: 'Something went wrong' }, { status: 500 })
  }
}
