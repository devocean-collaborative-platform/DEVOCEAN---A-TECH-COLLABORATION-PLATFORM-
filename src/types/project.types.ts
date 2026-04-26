// ─────────────────────────────────────────────────────────────────────────────
// project.types.ts
// Based on the 'projects', 'project_tech_stack', and 'project_likes' tables
// ─────────────────────────────────────────────────────────────────────────────

import type { User } from './user.types'

export interface Project {
  id: string
  user_id: string
  title: string
  description: string
  detailed_desc: string | null
  project_type: 'personal' | 'client' | 'open_source' | 'hackathon' | 'college' | 'startup'
  tech_domain: string
  tech_profession: string | null
  
  // Media & Links
  image_url: string | null
  github_url: string | null
  live_url: string | null
  documentation_url: string | null
  
  // Extra Info
  what_i_learned: string | null
  challenge_note: string | null
  is_open_source: boolean
  
  // Stats
  view_count: number
  like_count: number
  
  created_at: string
  updated_at: string
}

export interface ProjectTechStack {
  id: string
  project_id: string
  tech: string
  subdomain: string | null
}

export interface ProjectLike {
  id: string
  user_id: string
  project_id: string
  created_at: string
}

// Joined payload (e.g. for Feed or Detail view)
export interface ProjectWithDetails extends Project {
  user: Pick<User, 'id' | 'full_name' | 'username' | 'avatar_url' | 'primary_domain'>
  tech_stack: ProjectTechStack[]
  user_liked?: boolean // Computed flag for the current viewer
}

