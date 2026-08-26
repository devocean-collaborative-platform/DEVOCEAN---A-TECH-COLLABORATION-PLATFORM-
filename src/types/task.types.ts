import type { WorkspaceMember } from './workspace.types'

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export interface TaskPlanningMetadata {
  internal_state?: 'normal' | 'blocked' | 'waiting_member' | 'waiting_client' | 'pending_review'
  blocked_reason?: string
  waiting_on_member_id?: string
  completed_by_id?: string | null
  waiting_reason?: string
  waiting_client_reason?: string
  reviewer_id?: string
  comments_count?: number
  attachments_count?: number
  labels?: string[]
  estimate_points?: number
  sprint?: string
  milestone?: string
  start_date?: string
  dependency_ids?: string[]
  watcher_ids?: string[]
  linked_pr_urls?: string[]
  linked_thread_id?: string
  thread_url?: string
  [key: string]: unknown
}

export interface WorkspaceTask {
  task_id: string
  workspace_id: string
  title: string
  description?: string // Encrypted
  status: TaskStatus
  priority: TaskPriority
  assignee_ids: string[]
  due_date?: string
  created_by: string
  created_at: string
  updated_at: string
  completed_at?: string
  order_index: number
  is_archived: boolean
  parent_task_id?: string
  metadata: TaskPlanningMetadata
  
  // GitHub Two-Way Sync fields
  github_issue_number?: number | null
  github_issue_id?: number | null
  github_issue_url?: string | null
  is_github_sync: boolean
  
  // Decrypted fields (client-side only)
  decryptedDescription?: string
}

export interface TaskComment {
  comment_id: string
  task_id: string
  user_id: string
  content: string // Encrypted
  created_at: string
  updated_at: string
  is_deleted: boolean
  github_comment_id?: number | null
  
  // Decrypted fields
  decryptedContent?: string
}

export interface TaskActivity {
  activity_id: string
  task_id: string
  user_id: string
  action: 'created' | 'moved' | 'assigned' | 'commented' | 'completed'
  from_status?: TaskStatus
  to_status?: TaskStatus
  timestamp: string
  details: Record<string, any>
}
