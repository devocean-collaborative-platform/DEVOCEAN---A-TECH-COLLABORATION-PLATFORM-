import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/workspaces — List all workspaces (metadata only)
//
// IMPORTANT PRIVACY RULES:
//   ✅ Returns: workspace name, status, domain, dates, member count, owner, payment_mode
//   ❌ NEVER returns: messages, compensation_terms, legal docs, member details
//   Admin can see workspaces EXIST but CANNOT enter them.
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdmin()
    const supabase = await getAdminSupabase()

    const url = request.nextUrl
    const status = url.searchParams.get('status')
    const domain = url.searchParams.get('domain')
    const search = url.searchParams.get('search')
    const page = Math.max(1, Number(url.searchParams.get('page') || 1))
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') || 20)))
    const offset = (page - 1) * limit

    // Select ONLY safe metadata fields
    // workspace_subscriptions join is done SEPARATELY below because embedded
    // PostgREST joins are unreliable when the FK name isn't auto-detected.
    let query = supabase
      .from('workspaces')
      .select(`
        id,
        name,
        workspace_status,
        tech_domain,
        project_type,
        created_at,
        message_count,
        thread_count,
        link_count,
        users!workspaces_created_by_fkey (
          id,
          full_name,
          avatar_url
        ),
        workspace_members (id)
      `, { count: 'exact' })

    // Filter by workspace status
    if (status && ['pending', 'active', 'completed', 'archived'].includes(status)) {
      query = query.eq('workspace_status', status)
    }

    // Filter by tech domain
    if (domain) {
      query = query.eq('tech_domain', domain)
    }

    // Search by name
    if (search) {
      query = query.ilike('name', `%${search}%`)
    }

    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    const { data: rawWorkspaces, error, count } = await query

    if (error) {
      console.error('[admin/workspaces GET] Query error:', error)
      return NextResponse.json({ error: 'Failed to fetch workspaces' }, { status: 500 })
    }

    // ── Fetch payment modes in a single explicit query ────────────────────────
    // We query workspace_subscriptions directly using .in() on workspace_id
    // to get a payment_mode map — same pattern as the limits API uses.
    const workspaceIds = (rawWorkspaces ?? []).map((w: Record<string, unknown>) => w.id as string)
    const paymentModeMap: Record<string, string> = {}

    if (workspaceIds.length > 0) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data: subs } = await (supabase as unknown as { from: (t: string) => any })
        .from('workspace_subscriptions')
        .select('workspace_id, payment_mode')
        .in('workspace_id', workspaceIds)

      if (subs) {
        for (const sub of subs) {
          if (sub.workspace_id && sub.payment_mode) {
            paymentModeMap[sub.workspace_id] = sub.payment_mode
          }
        }
      }
    }

    // Transform: add member_count and payment_mode from our lookup map
    const workspaces = (rawWorkspaces ?? []).map((w: Record<string, unknown>) => {
      const members = w.workspace_members as Array<{ id: string }> | null
      return {
        id: w.id,
        name: w.name,
        workspace_status: w.workspace_status,
        tech_domain: w.tech_domain,
        project_type: w.project_type,
        created_at: w.created_at,
        message_count: w.message_count ?? 0,
        thread_count: w.thread_count ?? 0,
        link_count: w.link_count ?? 0,
        member_count: members?.length ?? 0,
        owner: w.users ?? null,
        payment_mode: paymentModeMap[w.id as string] ?? null,
      }
    })

    return NextResponse.json({
      workspaces,
      total: count ?? 0,
      page,
      limit,
    })

  } catch (err) {
    return handleAdminError(err)
  }
}
