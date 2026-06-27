// ─────────────────────────────────────────────────────────────────────────────
// notification.types.ts
// Must stay in sync with the CHECK constraint in DEVOCEAN_collab_fix.sql
// ─────────────────────────────────────────────────────────────────────────────

export type NotificationType =
  // ── Collaboration ──────────────────────────────────────────────────────────
  | 'collab_request'          // "X wants to collaborate with you"
  | 'collab_accepted'         // "Y accepted your collaboration request"
  | 'collab_rejected'         // "Y declined your collaboration request"
  | 'collab_cancelled'        // "X cancelled their collaboration request"
  | 'collab_expired'          // "Request expired"
  // ── Workspace / Team ──────────────────────────────────────────────────────
  | 'workspace_message'       // "New message in Workspace X"
  | 'team_message'            // Alias used by legacy code
  | 'team_member_joined'      // "A new member joined your team"
  | 'team_member_removed'     // "A member was removed from your team"
  | 'ownership_transferred'   // "Ownership of Workspace X transferred"
  | 'removal_scheduled'       // "You are scheduled to be removed"
  | 'workspace_completed'     // "Workspace X has been completed"
  | 'workspace_reactivated'   // "Workspace X subscription reactivated"
  | 'workspace_suspended'     // "Workspace X subscription suspended"
  | 'owner_inactive_warning'  // "Owner hasn't been active in X days"
  | 'legal_document_uploaded' // "A legal document was uploaded"
  // ── Opinions ──────────────────────────────────────────────────────────────
  | 'project_liked'           // "X liked your project"
  | 'opinion_liked'           // "X liked your opinion"
  | 'opinion_commented'       // "X commented on your opinion"
  | 'comment_replied'         // "X replied to your comment"
  // ── Hiring ────────────────────────────────────────────────────────────────
  | 'proposal_received'       // "A developer submitted a proposal"
  | 'proposal_accepted'       // "Your proposal was accepted"
  | 'hiring_post_liked'       // "X liked your hiring post"
  // ── Ownership / Reclaim ──────────────────────────────────────────────────
  | 'ownership_reclaim_requested' // "X is requesting ownership of workspace"
  // ── Payments ──────────────────────────────────────────────────────────────
  | 'subscription_renewed'
  | 'payment_failed'
  | 'subscription_cancelled'
  | 'subscription_expired'
  // ── Misc ──────────────────────────────────────────────────────────────────
  | 'review_received'         // "You have a new review"
  | 'direct_message'          // "New private message"
  | 'new_follower'            // "X started following you"
  | 'event_reminder'          // "Team event starts in 1 hour"
  | 'mention'                 // "X mentioned you"
  | 'team_mention'            // "X mentioned your team"
  | 'system_alert'            // "System update"
  | 'removal_undone'          // "Your removal was cancelled"
  | 'workspace_invite'
  | 'workspace_joined'
  | 'announcement'
  | 'proposal_submission'
  | 'proposal_approval'

export interface Notification {
  id: string
  user_id: string
  sender_id?: string

  // Content
  type: NotificationType
  message: string

  // Metadata stored as JSONB — added by DEVOCEAN_collab_fix.sql
  // Contains: sender_id, workspace_id, request_id, sender_name, etc.
  action_data?: Record<string, any> | null

  // Linkage (helps UI decide where to route the user on click)
  reference_type: 
    | 'collaboration_requests' 
    | 'workspaces' 
    | 'workspace' 
    | 'projects' 
    | 'opinions' 
    | 'opinion_comments' 
    | 'hiring_post' 
    | 'users'
    | 'legal_document'
    | null
  reference_id: string | null

  // State
  is_read: boolean
  read_at: string | null

  created_at: string
}

// Payload for the bell icon dropdown
export interface NotificationsPayload {
  notifications: Notification[]
  unreadCount: number
  userId?: string
}

