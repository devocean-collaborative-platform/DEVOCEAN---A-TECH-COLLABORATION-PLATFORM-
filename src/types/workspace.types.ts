// ─────────────────────────────────────────────────────────────────────────────
// workspace.types.ts
// Based on the 'workspaces', 'workspace_members', 'ownership_transfers' tables
// ─────────────────────────────────────────────────────────────────────────────

import type { User } from './user.types'
import type { CollaborationRequest } from './collaboration.types'

export interface Workspace {
  id: string
  name: string
  description: string | null
  created_by: string // user_id (UUID)
  tech_domain: string
  project_type: 'personal' | 'open_source' | 'startup_equity' | 'freelance' | 'hackathon'
  
  // Status
  workspace_status: 'pending' | 'active' | 'completed' | 'cancelled' | 'archived'
  subscription_status?: 'trial' | 'active' | 'grace_period' | 'warning' | 'blocked' | 'cancelled' | 'pending_cancellation'
  
  // Project Completion
  completion_message?: string | null
  complete_message?: string | null // Alias used in code
  
  // Terms
  compensation_terms: string | null
  terms_locked: boolean
  terms_locked_at: string | null
  
  // Activity Stats
  message_count: number
  thread_count: number
  link_count: number
  poll_count: number
  event_count: number
  last_message_at: string | null
  owner_last_active: string | null
  
  github_repo_url?: string | null
  created_at: string
}

export interface WorkspaceMember {
  id: string
  workspace_id: string
  user_id: string
  role: 'owner' | 'admin' | 'member' | 'observer'
  status: 'active' | 'inactive' | 'left' | 'removed'
  
  // Removal info
  removed_by: string | null // user_id (UUID)
  removal_reason: string | null
  removal_scheduled_at: string | null // for auto-kick scenarios
  
  // Leave Request
  leave_request_status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | null
  leave_request_message?: string | null

  project_role?: string | null
  joined_at: string
}

export interface OwnershipTransfer {
  id: string
  workspace_id: string
  from_user_id: string
  to_user_id: string
  transferred_at: string
}

// Joined payload for Dashboard
export interface WorkspaceWithDetails extends Workspace {
  members: Array<WorkspaceMember & { user: Pick<User, 'id' | 'full_name' | 'avatar_url' | 'overall_rating' | 'collab_count'> }>
  owner: Pick<User, 'id' | 'full_name' | 'avatar_url' | 'overall_rating' | 'collab_count'> // Resolved from members where role = 'owner'
  pending_requests?: CollaborationRequest[]
}

export interface MemberWithUser extends WorkspaceMember {
  user: {
    id: string
    clerk_id: string
    full_name: string
    avatar_url: string | null
    primary_domain: string | null
    username: string
    github_url?: string | null
  }
}

