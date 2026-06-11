import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { getSupabaseUserId, unauthorizedResponse, checkAccountStatus } from '@/lib/auth'
import { checkRateLimit, ratelimit } from '@/lib/rate-limit'
import { z } from 'zod'
import type { NextRequest } from 'next/server'

export const dynamic = 'force-dynamic'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const ToggleRoleSchema = z.object({
  status: z.enum(['open', 'closed']),
})

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/expertise-hub/roles/[roleId]
//
// Toggles a role between 'open' and 'closed' — owner of parent post only.
// No other status values are accepted.
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ roleId: string }> }
) {
  try {
    // ── Auth ──────────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const accountCheck = await checkAccountStatus(clerkId)
    if (accountCheck) return accountCheck

    const rateLimitResp = await checkRateLimit(ratelimit, clerkId)
    if (rateLimitResp) return rateLimitResp

    const supabaseUserId = await getSupabaseUserId(clerkId)
    if (!supabaseUserId) return Response.json({ error: 'User not found' }, { status: 404 })

    const { roleId } = await params
    const adminClient = await createAdminClient()

    // ── Fetch role with parent post to check ownership ────────────────────
    const { data: role, error: roleError } = await (adminClient as any)
      .from('expertise_hub_roles')
      .select('id, post_id, role_title, status, post:post_id ( owner_id )')
      .eq('id', roleId)
      .single()

    if (roleError || !role) {
      return Response.json({ error: 'Role not found' }, { status: 404 })
    }

    const postOwnerId = (role as any).post?.owner_id
    if (postOwnerId !== supabaseUserId) {
      return Response.json({ error: 'Forbidden — only the post owner can toggle role status' }, { status: 403 })
    }

    // ── Parse & validate body ─────────────────────────────────────────────
    let body: unknown
    try { body = await request.json() } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = ToggleRoleSchema.safeParse(body)
    if (!parsed.success) {
      return Response.json({ error: 'Validation failed', issues: parsed.error.flatten() }, { status: 400 })
    }

    // ── UPDATE role status ────────────────────────────────────────────────
    const { data: updated, error: updateError } = await (adminClient as any)
      .from('expertise_hub_roles')
      .update({ status: parsed.data.status, updated_at: new Date().toISOString() })
      .eq('id', roleId)
      .select('*')
      .single()

    if (updateError) {
      console.error('[hub/roles/[roleId]] PATCH error:', updateError)
      return Response.json({ error: updateError.message }, { status: 500 })
    }

    // ── Log activity ──────────────────────────────────────────────────────
    const action = parsed.data.status === 'open' ? 'ROLE_OPENED' : 'ROLE_CLOSED'
    await (adminClient as any).from('expertise_hub_activity_logs').insert({
      post_id:  (role as any).post_id,
      actor_id: supabaseUserId,
      action,
      metadata: { role_id: roleId, role_title: (role as any).role_title, new_status: parsed.data.status },
    })

    return Response.json({ role: updated }, { status: 200 })
  } catch (err: any) {
    console.error('[hub/roles/[roleId]] Unexpected PATCH error:', err)
    return Response.json({ error: 'Internal server error', details: err?.message }, { status: 500 })
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/expertise-hub/roles/[roleId]
//
// Always returns 405 — roles cannot be deleted by design.
// DB trigger also blocks any direct delete.
// ─────────────────────────────────────────────────────────────────────────────

export async function DELETE() {
  return Response.json(
    {
      error:   'METHOD_NOT_ALLOWED',
      message: 'Roles cannot be deleted. Use PATCH to open or close a role.',
    },
    {
      status:  405,
      headers: { Allow: 'PATCH' },
    }
  )
}
