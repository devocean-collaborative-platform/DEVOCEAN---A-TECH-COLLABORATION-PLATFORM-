import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { requireAdmin, handleAdminError, getAdminSupabase } from '@/lib/admin/requireAdmin'
import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// Validation
// ─────────────────────────────────────────────────────────────────────────────

const BanUserSchema = z.object({
  user_id: z.string().uuid(),
  action: z.enum(['ban', 'unban', 'suspend', 'unsuspend']),
  reason: z.string().max(500).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/users — List all users
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    await requireAdmin()
    const supabase = await getAdminSupabase()

    const url = request.nextUrl
    const search = url.searchParams.get('search')
    const domain = url.searchParams.get('domain')
    const status = url.searchParams.get('status') // 'active' | 'suspended'
    const page = Math.max(1, Number(url.searchParams.get('page') || 1))
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 20)))
    const offset = (page - 1) * limit

    // Select safe fields only — never clerk_id or sensitive auth fields
    let query = supabase
      .from('users')
      .select(`
        id,
        full_name,
        username,
        email,
        avatar_url,
        primary_domain,
        primary_profession,
        current_status,
        is_verified,
        is_suspended,
        is_banned,
        collab_count,
        overall_rating,
        subscription_tier,
        created_at
      `, { count: 'exact' })

    // Search by name or email
    if (search) {
      query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,username.ilike.%${search}%`)
    }

    // Filter by domain
    if (domain) {
      query = query.eq('primary_domain', domain)
    }

    // Filter by suspension status
    if (status === 'suspended') {
      query = query.eq('is_suspended', true)
    } else if (status === 'active') {
      query = query.eq('is_suspended', false)
    }

    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    const { data: users, error, count } = await query

    if (error) {
      console.error('[admin/users GET] Query error:', error)
      return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 })
    }

    return NextResponse.json({
      users: users ?? [],
      total: count ?? 0,
      page,
      limit,
    })

  } catch (err) {
    return handleAdminError(err)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/admin/users — Ban or unban a user
// ─────────────────────────────────────────────────────────────────────────────

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const admin = await requireAdmin()
    const supabase = await getAdminSupabase()

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }

    const parsed = BanUserSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
        { status: 422 }
      )
    }

    const { user_id, action, reason } = parsed.data

    // Cannot ban yourself
    if (user_id === admin.supabaseUserId) {
      return NextResponse.json(
        { error: 'Cannot ban yourself' },
        { status: 403 }
      )
    }

    // Cannot ban another admin
    const { data: targetAdmin } = await supabase
      .from('admin_accounts')
      .select('id')
      .eq('user_id', user_id)
      .eq('is_active', true)
      .maybeSingle()

    if (targetAdmin && action === 'ban') {
      return NextResponse.json(
        { error: 'Cannot ban another admin. Remove admin privileges first.' },
        { status: 403 }
      )
    }

    // Fetch user info for audit log
    const { data: targetUser, error: fetchError } = await supabase
      .from('users')
      .select('id, full_name, email')
      .eq('id', user_id)
      .single()

    if (fetchError || !targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    // Update status based on action
    const updateData: any = {}
    if (action === 'ban') {
      updateData.is_suspended = true
      updateData.is_banned = true
    } else if (action === 'unban') {
      updateData.is_suspended = false
      updateData.is_banned = false
    } else if (action === 'suspend') {
      updateData.is_suspended = true
    } else if (action === 'unsuspend') {
      updateData.is_suspended = false
      updateData.is_banned = false // Unsuspending also clears ban status
    }

    const { error: updateError } = await supabase
      .from('users')
      .update(updateData)
      .eq('id', user_id)

    if (updateError) {
      console.error('[admin/users PATCH] Update error:', updateError)
      return NextResponse.json({ error: 'Failed to update user' }, { status: 500 })
    }

    // Log to admin_action_log
    const { error: logError } = await supabase
      .from('admin_action_log')
      .insert({
        admin_id: admin.supabaseUserId,
        action_type: (action === 'ban' || action === 'suspend') ? 'ban_user' : 'unban_user',
        target_type: 'user',
        target_id: user_id,
        details: {
          reason: reason ?? 'No reason provided',
          user_name: targetUser.full_name,
          user_email: targetUser.email,
          action, // original specific action (ban/unban/suspend/unsuspend)
        },
      })

    if (logError) {
      console.error('[admin/users PATCH] Failed to log action:', logError)
    }

    // Invalidate caches so updates reflect immediately
    revalidatePath(`/profile/${user_id}`, 'page')
    revalidatePath(`/profile/[userId]`, 'page')
    revalidatePath('/search')
    revalidatePath('/admin/users')

    return NextResponse.json({ success: true, action, user_id })

  } catch (err) {
    return handleAdminError(err)
  }
}

