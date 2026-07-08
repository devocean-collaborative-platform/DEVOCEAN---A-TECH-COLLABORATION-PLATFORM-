import { createAdminClient } from '@/lib/supabase/server'

/**
 * createWorkspaceNotification
 *
 * Inserts a notification record into workspace_notifications.
 * Called from task, suggestion, legal, github, and thread API routes.
 * Uses the admin (service-role) client so RLS is bypassed on insert.
 * All workspace members will see this notification when they open the
 * notification panel. Each member has their own "cleared_at" timestamp
 * tracked in workspace_notification_reads.
 *
 * @param payload.workspaceId  - The workspace this notification belongs to
 * @param payload.actorId      - The user who triggered the event
 * @param payload.type         - Notification type string (e.g. 'task_created')
 * @param payload.title        - Short human-readable title
 * @param payload.body         - Detailed description shown in the panel
 * @param payload.metadata     - JSON payload with names, avatars, assignees, etc.
 * @param payload.referenceId  - ID of the entity created (task_id, suggestion id…)
 * @param payload.referenceType - Table/entity name ('workspace_tasks', etc.)
 */
export async function createWorkspaceNotification(payload: {
  workspaceId: string
  actorId: string
  type:
    | 'task_created'
    | 'suggestion_created'
    | 'thread_created'
    | 'code_review_created'
    | 'pr_raised'
    | 'resource_uploaded'
    | 'legal_document_uploaded'
    | string
  title: string
  body: string
  metadata?: Record<string, unknown>
  referenceId?: string
  referenceType?: string
}): Promise<void> {
  try {
    const admin = await createAdminClient()
    const { error } = await admin.from('workspace_notifications').insert({
      workspace_id:   payload.workspaceId,
      actor_id:       payload.actorId,
      type:           payload.type,
      title:          payload.title,
      body:           payload.body,
      metadata:       payload.metadata ?? {},
      reference_id:   payload.referenceId ?? null,
      reference_type: payload.referenceType ?? null,
    })
    if (error) {
      // Non-fatal: log but don't throw so the primary operation still succeeds
      console.error('[createWorkspaceNotification] DB insert error:', error.message)
    }
  } catch (err: any) {
    console.error('[createWorkspaceNotification] Exception:', err?.message ?? err)
  }
}
