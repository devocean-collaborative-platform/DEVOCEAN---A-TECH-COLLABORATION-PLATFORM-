// src/features/github-activity/types.ts

export enum PRStatus {
  OPEN = 'open',
  APPROVED = 'approved',
  CHANGES_REQUESTED = 'changes_requested',
  MERGED = 'merged',
  CLOSED = 'closed',
}

export enum CommentType {
  GENERAL = 'general',
  INLINE = 'inline',
  SNIPPET = 'snippet',
  APPROVAL = 'approval',
  CHANGE_REQUEST = 'change_request',
}

export enum GitHubRole {
  READ = 'read',
  PUSH = 'push',
  MAINTAIN = 'maintain',
}

export enum MergeMethod {
  MERGE = 'merge',
  SQUASH = 'squash',
  REBASE = 'rebase',
}

export enum BranchTaskType {
  FEATURE = 'feature',
  BUGFIX = 'bugfix',
  DEBUG = 'debug',
  HOTFIX = 'hotfix',
  REFACTOR = 'refactor',
  DOCS = 'docs',
}

export interface PRThread {
  id: string
  workspace_id: string
  pr_number: number
  pr_title: string
  pr_body?: string
  author_github: string
  author_user_id?: string
  author_avatar_url?: string
  branch_name?: string
  base_branch?: string
  github_url?: string
  status: PRStatus
  approvals_count: number
  changes_requested_count: number
  merge_method: MergeMethod
  merged_at?: string
  merged_by?: string
  merged_by_name?: string
  github_created_at?: string
  github_updated_at?: string
  created_at: string
  updated_at: string
}

export interface PRComment {
  id: string
  thread_id: string
  workspace_id: string
  author_id: string
  author_name?: string
  author_avatar?: string
  comment_type: CommentType
  body: string
  file_path?: string
  line_number?: number
  is_resolved: boolean
  resolved_by?: string
  resolved_at?: string
  created_at: string
}

export interface AuditEntry {
  id: string
  thread_id: string
  reviewer_id: string
  reviewer_name?: string
  reviewer_avatar?: string
  action: 'approved' | 'changes_requested' | 'merged' | 'commented'
  note?: string
  created_at: string
}

export interface ContributorStats {
  user_id: string
  user_name?: string
  user_avatar?: string
  commits_total: number
  prs_opened: number
  prs_merged: number
  approvals_given: number
  lines_added: number
  lines_removed: number
  last_commit_at?: string
}

export interface GitHubMember {
  id: string
  user_id: string
  github_username: string
  devocean_email: string
  repo_role: GitHubRole
  invited_at: string
  user_name?: string
  user_avatar?: string
}

export interface DiffFile {
  filename: string
  status: string
  additions: number
  deletions: number
  patch?: string
}

export interface PRDiff {
  pr_number: number
  title: string
  files: DiffFile[]
  stats: { additions: number; deletions: number; changed_files: number }
}

export interface GitHubBranch {
  name: string
  protected: boolean
  last_commit_sha: string
  last_commit_message: string
  last_commit_author: string
  last_commit_avatar?: string
  last_commit_date: string
  html_url: string
  assignment?: {
    id: string
    assigned_user_id: string
    assigned_user_name?: string
    assigned_user_avatar?: string
    task_type: BranchTaskType
  }
}
