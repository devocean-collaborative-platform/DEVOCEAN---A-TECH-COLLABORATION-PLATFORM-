export enum ProposalStatus {
  PENDING = 'PENDING',
  UNDER_REVIEW = 'UNDER_REVIEW',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
}

export enum RoleStatus {
  OPEN = 'open',
  CLOSED = 'closed',
}

export enum PostStatus {
  ACTIVE = 'active',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  DELETED = 'deleted',
}

export interface HubRole {
  id: string;
  post_id: string;
  role_title: string;
  key_requirement: string;
  full_requirements?: string;
  status: RoleStatus;
  filled_by_developer_id?: string;
  filled_at?: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface HubPost {
  id: string;
  owner_id: string;
  workspace_id?: string;
  project_title: string;
  team_name?: string;
  short_description: string;
  full_description?: string;
  tech_domain: string;
  tech_stack: string[];
  status: PostStatus;
  visibility: 'all_developers' | 'verified_only';
  project_status?: string;
  project_type?: string;
  interest_count: number;
  proposal_count: number;
  view_count: number;
  created_at: string;
  updated_at: string;
  roles?: HubRole[]; // Hydrated relation
  is_interested?: boolean;
  my_proposals?: any[];
}

export interface HubProposal {
  id: string;
  post_id: string;
  role_id: string;
  developer_id: string;
  expertise_summary: string;
  how_i_will_contribute: string;
  relevant_experience?: string;
  availability_hours: '5-10' | '10-20' | '20-30' | 'fulltime';
  tech_stack_for_role: string[];
  status: ProposalStatus;
  owner_note?: string;
  responded_at?: string;
  joined_workspace_id?: string;
  joined_at?: string;
  created_at: string;
  updated_at: string;
}

export interface HubFilters {
  searchTerm: string;
  techDomain: string | null;
  status: PostStatus | null;
}
