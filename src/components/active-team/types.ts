// ─────────────────────────────────────────────────────────────────────────────
// components/active-team/types.ts
// Discriminated union for all card entries shown on the Active Team page
// ─────────────────────────────────────────────────────────────────────────────

export type ProjectType =
  | 'personal'
  | 'open_source'
  | 'startup_equity'
  | 'freelance'
  | 'hackathon'

export type WorkspaceStatus = 'pending' | 'active' | 'completed' | 'cancelled'

export interface MemberAvatar {
  user_id: string
  full_name: string
  avatar_url: string | null
}

// ── A workspace the current user is actively part of ─────────────────────────
export interface WorkspaceEntry {
  kind: 'workspace'
  id: string
  name: string
  description: string | null
  tech_domain: string
  project_type: ProjectType
  workspace_status: WorkspaceStatus
  compensation_terms: string | null
  message_count: number
  my_role: 'owner' | 'admin' | 'member' | 'observer'
  member_count: number
  members: MemberAvatar[]
  joined_at: string
  accent_color: string
}

// ── A pending collab request where the current user is the RECEIVER ───────────
export interface RequestReceivedEntry {
  kind: 'request_received'
  request_id: string
  workspace_id: string | null
  workspace_name: string
  tech_domain: string
  project_type: ProjectType
  compensation_terms: string | null
  role_needed: string
  sender_role: string
  message: string
  status: string
  expires_at: string
  sender: MemberAvatar // The person who sent the invite
  accent_color: string
}

// ── A pending collab request the current user SENT ────────────────────────────
export interface RequestSentEntry {
  kind: 'request_sent'
  request_id: string
  workspace_id: string | null
  workspace_name: string
  tech_domain: string
  project_type: ProjectType
  compensation_terms: string | null
  role_needed: string
  sender_role: string
  message: string
  status: string
  expires_at: string
  receiver: MemberAvatar // The person being invited
  accent_color: string
}

export type CardEntry = WorkspaceEntry | RequestReceivedEntry | RequestSentEntry

