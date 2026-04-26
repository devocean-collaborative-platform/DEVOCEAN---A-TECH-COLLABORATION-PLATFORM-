import { auth } from '@clerk/nextjs/server'
import { createAdminClient } from '@/lib/supabase/server'
import { unauthorizedResponse } from '@/lib/auth'

// Typed escape hatch for payment tables
function paymentDb(supabase: Awaited<ReturnType<typeof createAdminClient>>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabase as unknown as { from: (table: string) => any }
}

export async function GET() {
  const { userId: authUserId } = await auth()
  if (!authUserId) return unauthorizedResponse()

  const supabase = await createAdminClient()
  const db = paymentDb(supabase)

  // 1. Get Supabase User ID
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', authUserId)
    .single()

  if (userError || !user?.id) {
    return Response.json({ error: 'USER_NOT_FOUND', should_show: false }, { status: 404 })
  }

  // 2. Check last prompt time in user_subscriptions
  const { data: sub, error: subError } = await db
    .from('user_subscriptions')
    .select('last_upgrade_prompt_shown, upgrade_prompt_dismissed_count')
    .eq('user_id', user.id)
    .single()

  if (subError || !sub) {
    return Response.json({ error: 'NO_SUBSCRIPTION_ROW', should_show: false }, { status: 404 })
  }

  // 3. Evaluate 24-hour rule
  let shouldShow = false
  const now = new Date()

  if (!sub.last_upgrade_prompt_shown) {
    shouldShow = true
  } else {
    const lastShown = new Date(sub.last_upgrade_prompt_shown as string)
    const diffMs = now.getTime() - lastShown.getTime()
    const diffHours = diffMs / (1000 * 60 * 60)
    if (diffHours >= 24) {
      shouldShow = true
    }
  }

  // 4. Update if showing
  if (shouldShow) {
    // Update counter and timestamp
    const dismissedCount = (sub.upgrade_prompt_dismissed_count as number) || 0
    await db
      .from('user_subscriptions')
      .update({
        last_upgrade_prompt_shown: now.toISOString(),
        upgrade_prompt_dismissed_count: dismissedCount + 1,
      })
      .eq('user_id', user.id)

    // Log the prompt
    await db.from('upgrade_prompt_log').insert({
      user_id: user.id,
      prompt_type: '24h_cycle',
      shown_at: now.toISOString(),
    })
  }

  return Response.json({
    should_show: shouldShow,
    trigger: shouldShow ? '24h_cycle' : null,
  })
}

