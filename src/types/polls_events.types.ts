// ─────────────────────────────────────────────────────────────────────────────
// polls_events.types.ts
// Based on polls, poll_options, poll_responses, and meeting_events tables
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Poll structure stored in DB.
 * The 'question' is typically encrypted in the messages table,
 * but the polls table stores the core poll metadata.
 */
export interface Poll {
  id: string
  message_id: string | null
  workspace_id: string
  question: string
  expires_at: string | null
  allow_multiple: boolean | null
  created_by: string
  created_at: string | null
}

export interface PollOption {
  id: string
  poll_id: string
  option_text: string
  created_at: string | null
}

export interface PollResponse {
  id: string
  poll_id: string
  option_id: string
  user_id: string
  created_at: string | null
}

/**
 * Meeting event structure.
 * Details like title/description are usually encrypted in the associated message.
 */
export interface MeetingEvent {
  id: string
  message_id: string | null
  workspace_id: string
  title: string
  description: string | null
  starts_at: string
  ends_at: string | null
  location: string | null
  created_by: string
  created_at: string | null
  reminders_enabled_at?: string | null
  reminder_sent_at?: string | null
}

export interface EventResponse {
  id: string
  event_id: string
  user_id: string
  status: 'attending' | 'declined' | 'interested' | 'pending'
  created_at: string
  updated_at: string
}

// Joined payload for UI rendering
export interface PollWithData extends Poll {
  options: PollOption[]
  responses: PollResponse[]
}

export interface EventWithData extends MeetingEvent {
  responses: EventResponse[]
}

