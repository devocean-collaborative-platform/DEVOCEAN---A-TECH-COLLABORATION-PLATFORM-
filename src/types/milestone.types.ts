// src/types/milestone.types.ts
// TypeScript types for the Milestone Management system

export type MilestonePriority = 'low' | 'medium' | 'high' | 'critical'
export type MilestoneHealth   = 'on_track' | 'at_risk' | 'delayed' | 'completed'
export type MilestoneStatus   = 'upcoming' | 'in_progress' | 'completed' | 'archived'
export type DeliverableStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'
export type RiskSeverity      = 'low' | 'medium' | 'high' | 'critical'
export type RiskStatus        = 'open' | 'monitoring' | 'resolved'
export type DependencyType    = 'finish_to_start' | 'start_to_start' | 'finish_to_finish'

// ── Core User shape used in milestone responses ─────────────────────────────

export interface MilestoneUser {
  id: string
  full_name: string | null
  avatar_url: string | null
}

// ── Milestone ────────────────────────────────────────────────────────────────

export interface Milestone {
  id: string
  workspace_id: string
  name: string
  description: string | null
  objective: string | null
  owner_id: string | null
  supporting_member_ids: string[]
  start_date: string | null   // ISO date string
  target_date: string | null  // ISO date string
  completed_at: string | null
  completed_by: string | null
  priority: MilestonePriority
  health: MilestoneHealth
  status: MilestoneStatus
  progress: number            // 0-100
  final_notes: string | null
  created_by: string
  created_at: string
  updated_at: string
  // Joined
  owner?: MilestoneUser | null
  creator?: MilestoneUser | null
  deliverables?: MilestoneDeliverable[]
  task_links?: MilestoneTaskLink[]
  dependencies?: MilestoneDependency[]
  risks?: MilestoneRisk[]
  updates?: MilestoneUpdate[]
  // Computed
  total_tasks?: number
  completed_tasks?: number
  total_deliverables?: number
  completed_deliverables?: number
  days_remaining?: number
  days_overdue?: number
  duration?: number // days

  // Supabase explicit joins
  milestone_deliverables?: MilestoneDeliverable[]
  milestone_task_links?: MilestoneTaskLink[]
  milestone_dependencies?: MilestoneDependency[]
  milestone_risks?: MilestoneRisk[]
  milestone_updates?: MilestoneUpdate[]
  milestone_activity?: MilestoneActivity[]
}

// ── Deliverable ──────────────────────────────────────────────────────────────

export interface MilestoneDeliverable {
  id: string
  milestone_id: string
  name: string
  description: string | null
  owner_id: string | null
  target_date: string | null
  status: DeliverableStatus
  progress: number
  notes: string | null
  created_at: string
  updated_at: string
  // Joined
  owner?: MilestoneUser | null
  task_links?: MilestoneTaskLink[]
  milestone_task_links?: MilestoneTaskLink[]
}

// ── Task Link ────────────────────────────────────────────────────────────────

export interface MilestoneTaskLink {
  id: string
  milestone_id: string
  deliverable_id: string | null
  task_id: string
  linked_by: string | null
  linked_at: string
  // Joined task data
  task?: {
    id: string
    title: string
    status: string
    assignee_id: string | null
  }
}

// ── Dependency ───────────────────────────────────────────────────────────────

export interface MilestoneDependency {
  id: string
  milestone_id: string
  depends_on_milestone: string
  dependency_type: DependencyType
  created_at: string
  // Joined
  depends_on?: Pick<Milestone, 'id' | 'name' | 'health' | 'status' | 'progress' | 'target_date'>
}

// ── Risk ─────────────────────────────────────────────────────────────────────

export interface MilestoneRisk {
  id: string
  milestone_id: string
  title: string
  description: string | null
  severity: RiskSeverity
  owner_id: string | null
  status: RiskStatus
  resolution_date: string | null
  related_deliverable_id: string | null
  resolution_notes: string | null
  created_at: string
  updated_at: string
  // Joined
  owner?: MilestoneUser | null
}

// ── Update ───────────────────────────────────────────────────────────────────

export interface MilestoneUpdate {
  id: string
  milestone_id: string
  author_id: string
  content: string
  progress_snapshot: number | null
  health_snapshot: MilestoneHealth | null
  created_at: string
  // Joined
  author?: MilestoneUser | null
}

// ── Activity ─────────────────────────────────────────────────────────────────

export interface MilestoneActivity {
  id: string
  milestone_id: string
  actor_id: string | null
  action: string
  entity_type: string | null
  entity_id: string | null
  previous_value: string | null
  new_value: string | null
  created_at: string
  // Joined
  actor?: MilestoneUser | null
}

// ── Comment ──────────────────────────────────────────────────────────────────

export interface MilestoneComment {
  id: string
  milestone_id: string
  author_id: string
  content: string
  parent_id: string | null
  created_at: string
  updated_at: string
  // Joined
  author?: MilestoneUser | null
  replies?: MilestoneComment[]
}

// ── API Request/Response types ───────────────────────────────────────────────

export interface CreateMilestonePayload {
  name: string
  description?: string
  objective?: string
  owner_id?: string
  supporting_member_ids?: string[]
  start_date?: string
  target_date?: string
  priority?: MilestonePriority
  health?: MilestoneHealth
  deliverables?: Array<{
    name: string
    description?: string
    owner_id?: string
    target_date?: string
  }>
}

export interface UpdateMilestonePayload extends Partial<CreateMilestonePayload> {
  status?: MilestoneStatus
  health?: MilestoneHealth
  progress?: number
  completed_at?: string
  completed_by?: string
  final_notes?: string
}

export interface CreateDeliverablePayload {
  name: string
  description?: string
  owner_id?: string
  target_date?: string
  notes?: string
}

export interface CreateRiskPayload {
  title: string
  description?: string
  severity?: RiskSeverity
  owner_id?: string
  resolution_date?: string
  related_deliverable_id?: string
}

export interface CreateUpdatePayload {
  content: string
  progress_snapshot?: number
  health_snapshot?: MilestoneHealth
}

export interface CreateCommentPayload {
  content: string
  parent_id?: string
}

// ── Dashboard metrics ────────────────────────────────────────────────────────

export interface MilestoneDashboardStats {
  total: number
  completed: number
  in_progress: number
  upcoming: number
  at_risk: number
  delayed: number
  overall_health: 'healthy' | 'needs_attention' | 'critical'
  overall_progress: number
}
