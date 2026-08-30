// ─────────────────────────────────────────────────────────────────────────────
// opinion.types.ts
// Based on the 'opinions', 'opinion_likes', 'opinion_comments', 'opinion_hashtags' tables
// ─────────────────────────────────────────────────────────────────────────────

export interface Opinion {
  id: string
  user_id: string
  title: string | null
  body: string
  category: string | null
  
  // Dev Signals enhancements
  signal_type: 'general' | 'blocker' | 'experiment' | 'co-builder' | 'progress' | 'build-log' | null
  build_log_id: string | null
  tech_requirements: string[] | null
  
  // Media & Links
  image_urls: string[] | null // Array of max 4
  link_urls: string[] | null
  link_titles: string[] | null
  
  // Stats
  like_count: number
  comment_count: number
  
  // State
  is_edited: boolean
  
  created_at: string
  updated_at: string
}

export interface BuildLog {
  id: string
  user_id: string
  title: string
  status: 'active' | 'paused' | 'completed'
  last_updated_at: string
  created_at: string
}

export interface SignalHelper {
  id: string
  opinion_id: string
  user_id: string
  created_at: string
}

export interface OpinionLike {
  id: string
  opinion_id: string
  user_id: string
  created_at: string
}

export interface OpinionComment {
  id: string
  opinion_id: string
  user_id: string
  parent_id: string | null // For nested replies
  body: string
  
  like_count: number
  is_deleted: boolean
  user_liked?: boolean // Computed
  
  created_at: string
  
  // Relational data when joined
  user?: {
    id: string
    full_name: string
    username: string
    avatar_url: string | null
    clerk_id: string | null
  }
}

export type UIComment = OpinionComment & {
  replies?: UIComment[]
}
export interface OpinionHashtag {
  id: string
  opinion_id: string
  hashtag: string // Lowercase, no punctuation
  created_at: string
}

// Joined payload for the Feed
export interface OpinionFeedItem extends Opinion {
  user: { 
    id: string; 
    full_name: string; 
    username: string; 
    avatar_url: string | null; 
    primary_domain: string | null;
    tagline?: string | null;
    user_tech_stack?: string | null;
    subscription_tier?: string | null;
    is_admin?: boolean | null;
    is_verified?: boolean | null;
    clerk_id?: string | null;
  }
  hashtags: string[]
  user_liked?: boolean // Computed
  user_saved?: boolean // Computed
  is_owner?: boolean // Computed
  help_count?: number // I Can Help count
  user_offered_help?: boolean // Whether current user offered help
}

