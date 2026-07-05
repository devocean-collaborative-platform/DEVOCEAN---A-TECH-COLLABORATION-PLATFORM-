import { NextRequest, NextResponse } from 'next/server'
import { processDueEventReminders } from '@/lib/events/processDueEventReminders'

/**
 * POST /api/event-reminders/process
 * Internal endpoint to manually trigger reminder processing for a specific workspace.
 * The scheduled cron job at /api/cron/event-reminders runs this for all workspaces.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => ({}))
    const workspaceId: string | undefined = body?.workspace_id

    const sent = await processDueEventReminders(workspaceId)
    return NextResponse.json({ success: true, sent })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error'
    console.error('[event-reminders/process] Error:', err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
