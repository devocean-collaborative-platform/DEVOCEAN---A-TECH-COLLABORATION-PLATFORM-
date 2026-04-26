export interface Milestone {
  id: string
  workspace_id: string
  title: string
  description: string | null
  status: 'pending' | 'completed'
  signed_off_by: string | null
  created_by: string
  created_at: string
  updated_at: string
  created_by_user?: {
    id: string
    full_name: string
    avatar_url: string | null
  }
  signed_off_by_user?: {
    id: string
    full_name: string
    avatar_url: string | null
  }
}

