// ─────────────────────────────────────────────────────────────────────────────
// user.types.ts
// Based on the 'users' and related profile tables
// ─────────────────────────────────────────────────────────────────────────────

export interface User {
  id: string
  clerk_id: string
  full_name: string
  username: string
  email: string
  avatar_url: string | null
  tagline: string | null
  about: string | null
  primary_domain: string | null
  primary_profession: string | null
  location: string | null
  current_status: 'student' | 'fresher' | 'experienced' | 'freelancer' | 'founder' | 'open_to_work'
  user_role: 'developer' | 'client' | 'admin' | null
  
  // Social & Links
  github_url: string | null
  linkedin_url: string | null
  portfolio_url: string | null
  twitter_url: string | null
  
  // Platform Stats
  collab_count: number
  review_count: number
  overall_rating: number
  response_rate: number
  profile_complete: number
  
  // Status Flags
  is_verified: boolean
  is_active: boolean
  is_suspended: boolean
  is_banned: boolean
  onboarding_done: boolean
  
  // Subscription & Activity
  subscription_tier: 'free' | 'pro' | 'enterprise'
  developer_plan: 'developer_free' | 'developer_pro'
  last_active_at: string
  created_at: string
  updated_at: string
}

export interface UserSkill {
  id: string
  user_id: string
  skill: string
  proficiency: 'beginner' | 'intermediate' | 'advanced' | 'expert' | null
  category: string | null
  created_at: string
}

export interface UserTechStack {
  id: string
  user_id: string
  tech_domain: string | null
  subdomain: string | null
  tech: string
  proficiency: 'beginner' | 'intermediate' | 'advanced' | 'expert' | null
  created_at: string
}

export interface UserExperience {
  id: string
  user_id: string
  company: string
  role: string
  description: string | null
  start_date: string // DATE format YYYY-MM-DD
  end_date: string | null // DATE format YYYY-MM-DD
  is_current: boolean
  created_at: string
}

export interface UserEducation {
  id: string
  user_id: string
  institution: string
  degree: string | null
  field: string | null
  start_year: number | null
  end_year: number | null
  is_current: boolean
  created_at: string
}

export interface UserCertificate {
  id: string
  user_id: string
  title: string
  issuer: string | null
  issued_at: string | null // DATE
  duration: string | null // e.g., '1 month', '40 hours'
  description: string | null
  image_url: string | null
  created_at: string
}

export interface OpenSourceContribution {
  id: string
  user_id: string
  repo_name: string
  repo_url: string
  contribution_type: 'pr' | 'issue' | 'docs' | 'other'
  description: string | null
  contributed_at: string | null // DATE
  created_at: string
}

export interface PlatformSettings {
  id: string
  user_id: string
  email_notif: boolean
  message_notif: boolean
  collab_notif: boolean
  show_email: boolean
  show_status: boolean
  updated_at: string
}

export interface ClientProfile {
  id: string
  user_id: string
  display_name: string
  company_name: string | null
  position_in_company: string | null
  company_website: string | null
  company_size: string | null
  industry: string | null
  about: string | null
  tagline: string | null
  location: string | null
  timezone: string
  is_hiring: boolean
  is_verified: boolean
  avg_developer_rating: number | null
  total_completed: number
  total_posts: number
  total_approved: number
  created_at: string
  updated_at: string
}

// Full profile payload (often returned by API /me)
export interface FullUserProfile extends User {
  skills?: UserSkill[]
  tech_stack?: UserTechStack[]
  experience?: UserExperience[]
  education?: UserEducation[]
  certificates?: UserCertificate[]
  open_source?: OpenSourceContribution[]
  settings?: PlatformSettings
  client_profiles?: ClientProfile[]
}

