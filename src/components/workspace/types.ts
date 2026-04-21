import type { Workspace } from '@/types/workspace.types'

export interface WorkspaceMemberAvatar {
  id: string
  full_name: string
  avatar_url: string | null
  current_status: 'open' | 'in_team' | 'busy' | string
  last_active_at: string | null
}

export interface WorkspaceMemberInfo {
  id: string
  role: string
  status: string
  users: WorkspaceMemberAvatar
}

export interface WorkspaceChatProps {
  workspace: Workspace
  currentUserId: string
  members: WorkspaceMemberInfo[]
}

export interface WorkspaceSidebarProps {
  workspace: Workspace
  members: WorkspaceMemberInfo[]
  myRole: string
}

export interface WorkspaceHeaderProps {
  workspace: Workspace
  members: WorkspaceMemberInfo[]
  myRole: string
}
