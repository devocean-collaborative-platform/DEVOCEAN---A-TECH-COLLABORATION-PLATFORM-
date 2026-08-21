import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/cron/expire-pro-subscriptions
//
// Runs daily via Vercel Cron.
// Finds all Developer Pro users whose subscription is cancelled AND whose
// billing_cycle_end has already passed, then downgrades them to free tier:
//   - developer_plan  → 'developer_free'
//   - is_verified     → false
//   - sends in-app notification
//
// This is the fallback for cases where Razorpay's subscription.cancelled
// webhook doesn't fire reliably (e.g. in test mode).
// ─────────────────────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  // Protect cron endpoint — Vercel sets this header automatically
  const authHeader = req.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const supabase = await createAdminClient()
    const db = supabase as unknown as { from: (t: string) => any }
    const now = new Date().toISOString()

    // Find cancelled subscriptions where billing cycle has already ended
    // and the user is still on developer_pro plan
    const { data: expiredSubs, error: fetchError } = await db
      .from('user_developer_subscriptions')
      .select('user_id, billing_cycle_end')
      .eq('status', 'cancelled')
      .lt('billing_cycle_end', now)

    if (fetchError) {
      console.error('[cron/expire-pro] fetch error:', fetchError)
      return NextResponse.json({ error: 'DB fetch failed', details: fetchError.message }, { status: 500 })
    }

    if (!expiredSubs || expiredSubs.length === 0) {
      return NextResponse.json({ success: true, downgraded: 0 })
    }

    const userIds = expiredSubs.map((s: any) => s.user_id)

    // Only downgrade users who are still on developer_pro
    // (avoid unnecessary updates if already downgraded)
    const { data: proUsers, error: proFetchError } = await db
      .from('users')
      .select('id')
      .in('id', userIds)
      .eq('developer_plan', 'developer_pro')

    if (proFetchError) {
      console.error('[cron/expire-pro] proUsers fetch error:', proFetchError)
      return NextResponse.json({ error: 'DB fetch failed', details: proFetchError.message }, { status: 500 })
    }

    if (!proUsers || proUsers.length === 0) {
      return NextResponse.json({ success: true, downgraded: 0, message: 'No users needed downgrade' })
    }

    const proUserIds = proUsers.map((u: any) => u.id)

    // Downgrade all qualifying users in one query
    const { error: updateError } = await db
      .from('users')
      .update({
        developer_plan: 'developer_free',
        is_verified:    false,
        updated_at:     now,
      })
      .in('id', proUserIds)

    if (updateError) {
      console.error('[cron/expire-pro] downgrade update error:', updateError)
      return NextResponse.json({ error: 'Downgrade failed', details: updateError.message }, { status: 500 })
    }

    // Send in-app notification to each downgraded user
    const notifications = proUserIds.map((userId: string) => ({
      user_id:    userId,
      type:       'system_alert',
      title:      'Developer Pro expired',
      message:    'Your Developer Pro subscription has ended. You have been moved to the free tier.',
      is_read:    false,
      created_at: now,
    }))

    await db.from('notifications').insert(notifications)

    console.log(`[cron/expire-pro] Downgraded ${proUserIds.length} user(s) to free tier`)
    return NextResponse.json({ success: true, downgraded: proUserIds.length, user_ids: proUserIds })

  } catch (err: any) {
    console.error('[cron/expire-pro] unexpected error:', err)
    return NextResponse.json({ error: 'Internal error', details: err.message }, { status: 500 })
  }
}
