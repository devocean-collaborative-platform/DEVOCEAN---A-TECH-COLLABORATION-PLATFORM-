import { createAdminClient } from '@/lib/supabase/server'
import { NextRequest } from 'next/server'
import { processDueEventReminders } from '@/lib/events/processDueEventReminders'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const sent = await processDueEventReminders()
    return Response.json({ success: true, sent })
  } catch (err: unknown) {
    console.error('[cron/event-reminders] Error:', err)
    const message = err instanceof Error ? err.message : 'Internal server error'
    return Response.json({ error: message }, { status: 500 })
  }
}
