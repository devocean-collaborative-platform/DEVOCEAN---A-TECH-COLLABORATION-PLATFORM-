import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>): { from: (t: string) => any } {
  return supabase as unknown as { from: (t: string) => any }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payments/workspace/warning-dismiss
//
// Dismisses the billing warning banner for a workspace subscription.
// Requester must be an active workspace member.
//
// Body: { workspace_id: string }
// ─────────────────────────────────────────────────────────────────────────────

interface DismissBody {
  workspace_id: string
}

export async function POST(request: Request) {
  try {
    // ── Auth Check ────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    let body: DismissBody
    try {
      body = (await request.json()) as DismissBody
    } catch {
      return Response.json({ error: 'INVALID_BODY', message: 'Request body must be valid JSON.' }, { status: 400 })
    }

    const { workspace_id } = body
    if (!workspace_id) {
      return Response.json({ error: 'MISSING_FIELD', message: 'workspace_id is required.' }, { status: 400 })
    }

    const supabase = await createAdminClient()
    const db = paymentDb(supabase)

    // Resolve Clerk ID → Supabase user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', clerkId)
      .single()

    if (userError || !user) {
      return Response.json({ error: 'USER_NOT_FOUND', message: 'User record not found.' }, { status: 404 })
    }

    // Verify requester is an active workspace member
    const { data: membership, error: memberError } = await supabase
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', workspace_id)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single()

    if (memberError || !membership) {
      return Response.json(
        { error: 'NOT_MEMBER', message: 'You are not an active member of this workspace.' },
        { status: 403 },
      )
    }

    const now = new Date().toISOString()

    // Dismiss the warning in the subscription record
    const { error: updateError } = await db
      .from('workspace_subscriptions')
      .update({
        warning_dismissed:    true,
        warning_dismissed_at: now,
        updated_at:           now,
      })
      .eq('workspace_id', workspace_id)

    if (updateError) {
      console.error('[workspace/warning-dismiss] DB update error:', updateError)
      return Response.json({ error: 'DB_ERROR', message: 'Failed to dismiss subscription warning.' }, { status: 500 })
    }

    return Response.json({
      success: true,
      message: 'Subscription renewal warning banner dismissed.',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal Server Error'
    console.error('[workspace/warning-dismiss] Unexpected error:', err)
    return Response.json({ error: 'INTERNAL_ERROR', message }, { status: 500 })
  }
}
