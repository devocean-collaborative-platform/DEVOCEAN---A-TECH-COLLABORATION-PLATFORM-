// ─────────────────────────────────────────────────────────────────────────────
// collaboration.types.ts
// Based on the 'collaboration_requests', 'collaboration_reviews' tables
// ─────────────────────────────────────────────────────────────────────────────

export interface CollaborationRequest {
  id: string
  sender_id: string
  receiver_id: string
  workspace_id: string
  attached_project_id: string | null
  
  // Request Details
  message: string
  sender_role: string
  role_needed: string
  project_description: string | null
  
  // Status
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired'
  rejection_reason: string | null
  
  // Timestamps
  expires_at: string
  created_at: string
  updated_at: string
  
  // Optional Join Data (for API responses)
  sender?: { id: string; full_name: string; avatar_url: string | null; username?: string }
  receiver?: { id: string; full_name: string; avatar_url: string | null; username?: string }
}

export interface CollaborationReview {
  id: string
  workspace_id: string
  reviewer_id: string
  reviewed_id: string
  
  // Rating Metrics (0.5 to 5.0)
  overall_rating: number
  communication: number
  technical_skill: number
  reliability: number
  teamwork: number
  transparency: number
  
  // Feedback
  comment: string | null
  
  created_at: string
}

// Joined payload for Dashboard
export interface CollaborationRequestWithUsers extends CollaborationRequest {
  sender: { id: string; full_name: string; avatar_url: string | null }
  receiver: { id: string; full_name: string; avatar_url: string | null }
  workspace: { id: string; name: string }
}

