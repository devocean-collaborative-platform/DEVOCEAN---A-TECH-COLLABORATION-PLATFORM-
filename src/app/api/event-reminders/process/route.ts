import { auth } from '@clerk/nextjs/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { processDueEventReminders } from '@/lib/events/processDueEventReminders'

export async function POST() {
  try {
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const userId = await getSupabaseUserId(clerkId)
    if (!userId) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    const sent = await processDueEventReminders()
    return Response.json({ success: true, sent })
  } catch (err: unknown) {
    console.error('[event-reminders/process] Error:', err)
    const message = err instanceof Error ? err.message : 'Internal server error'
    return Response.json({ error: message }, { status: 500 })
  }
}
