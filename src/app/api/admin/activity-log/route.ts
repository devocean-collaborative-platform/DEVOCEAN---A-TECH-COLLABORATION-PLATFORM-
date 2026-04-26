import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/activity-log — Retrieve audit logs
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdmin()
    const supabase = await getAdminSupabase()

    const url = request.nextUrl
    const type = url.searchParams.get('type')
    const page = Math.max(1, Number(url.searchParams.get('page') || 1))
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 50)))
    const offset = (page - 1) * limit

    let query = supabase
      .from('admin_action_log')
      .select(`
        *,
        admin:admin_id (full_name, avatar_url)
      `, { count: 'exact' })

    if (type && type !== 'all') {
      query = query.eq('action_type', type)
    }

    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    const { data: logs, count, error } = await query

    if (error) {
      console.error('[admin/activity-log] Query error:', error)
      return NextResponse.json({ error: 'Failed to fetch logs' }, { status: 500 })
    }

    return NextResponse.json({
      logs: logs ?? [],
      total: count ?? 0,
      page,
      limit,
    })

  } catch (err) {
    return handleAdminError(err)
  }
}

