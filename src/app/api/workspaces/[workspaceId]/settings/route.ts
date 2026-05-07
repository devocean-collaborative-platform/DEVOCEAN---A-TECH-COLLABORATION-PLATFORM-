import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

const PatchSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  description: z.string().max(2000).optional(),
  github_repo_url: z.string().url().max(255).optional().or(z.literal('')),
})

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const userId = await getSupabaseUserId(clerkId)
    if (!userId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { workspaceId } = await params
    const supabase = await createAdminClient()

    // Verify owner
    const { data: mem } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .eq('status', 'active')
      .maybeSingle()

    const isAuthority = mem?.role === 'owner' || mem?.role === 'admin'
    if (!isAuthority) {
      return Response.json({ error: 'Only the owner or an admin can edit settings' }, { status: 403 })
    }

    let body: unknown
    try { body = await req.json() } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }) }

    const parsed = PatchSchema.safeParse(body)
    if (!parsed.success) return Response.json({ error: 'Validation failed', issues: parsed.error.flatten() }, { status: 400 })

    const updates: Record<string, string> = {}
    if (parsed.data.name) updates.name = parsed.data.name
    if (parsed.data.description !== undefined) updates.description = parsed.data.description
    if (parsed.data.github_repo_url !== undefined) updates.github_repo_url = parsed.data.github_repo_url

    const { error } = await supabase.from('workspaces').update(updates).eq('id', workspaceId)
    if (error) return Response.json({ error: 'Failed to update workspace' }, { status: 500 })

    return Response.json({ ok: true })
  } catch (err: any) {
    console.error('[workspace/settings] error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
