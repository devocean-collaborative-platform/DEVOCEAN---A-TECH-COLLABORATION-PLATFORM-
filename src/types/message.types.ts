// ─────────────────────────────────────────────────────────────────────────────
// message.types.ts
// Based on the 'messages', 'discussion_threads', 'thread_replies', 'shared_links' tables
// ─────────────────────────────────────────────────────────────────────────────

export interface Message {
  id: string
  workspace_id: string
  sender_id: string
  content: string // Encrypted internally, decrypted on client
  is_encrypted: boolean
  
  // Features
  reply_to_id: string | null
  link_url: string | null
  link_type: 'github_pr' | 'github_repo' | 'figma' | 'zoom' | 'meet' | 'teams' | 'whereby' | 'loom' | 'vercel' | 'generic' | 'github' | 'jira' | 'docs' | 'other' | 'video_call' | 'file' | null
  message_type?: 'text' | 'image' | 'file' | 'link' | 'poll' | 'event' | 'code_review'
  attachment_url?: string | null
  attachment_name?: string | null
  attachment_size?: number | null
  attachment_mime_type?: string | null
  
  // Status
  is_pinned: boolean
  pinned_by?: string | null
  is_deleted: boolean
  is_edited?: boolean
  is_system_message?: boolean
  
  created_at: string
  updated_at?: string | null
}

export interface DiscussionThread {
  id: string
  workspace_id: string
  title: string
  body: string | null
  created_by: string
  
  // Status / Stats
  is_resolved: boolean
  reply_count: number
  
  resolved_at: string | null
  created_at: string
  workflow_status?: 'open' | 'in_discussion' | 'converted_to_task' | 'resolved'
  tags?: string[]
  linked_task_id?: string | null
  decision_reply_id?: string | null
  updated_at?: string
}

export interface ThreadReply {
  id: string
  thread_id: string
  sender_id: string
  content: string
  is_deleted: boolean
  sender?: { id: string; full_name: string; avatar_url: string | null }
  created_at: string
}

export interface SharedLink {
  id: string
  workspace_id: string
  shared_by: string
  message_id: string | null
  
  url: string
  title: string | null
  link_type: 'github_pr' | 'github_repo' | 'figma' | 'zoom' | 'meet' | 'teams' | 'whereby' | 'loom' | 'vercel' | 'generic' | 'github' | 'jira' | 'docs' | 'other' | 'video_call' | 'file' | null
  description?: string | null
  
  created_at: string
}

// Joined payload for Chat UI
export interface MessageWithSender extends Message {
  sender: { 
    id: string; 
    full_name: string; 
    avatar_url: string | null;
    subscription_tier?: string;
    developer_plan?: string;
    is_admin?: boolean;
    is_verified?: boolean;
  }
  reply_to?: Pick<Message, 'content' | 'id'> & {
    sender_id?: string
    decryptedContent?: string | null
    is_encrypted?: boolean
    sender?: { id: string; full_name: string; avatar_url: string | null }
  }
}

// Message after client-side AES-GCM decryption
export interface DecryptedMessage extends Message {
  /** The plaintext content after decryption. null means decryption failed. */
  decryptedContent: string | null
  sender: { 
    id: string; 
    full_name: string; 
    avatar_url: string | null;
    subscription_tier?: string;
    developer_plan?: string;
    is_admin?: boolean;
    is_verified?: boolean;
  }
  reply_to?: Pick<Message, 'content' | 'id'> & {
    sender_id?: string
    decryptedContent?: string | null
    is_encrypted?: boolean
    sender?: { id: string; full_name: string; avatar_url: string | null }
  }
}

// Emoji reaction on a message
export interface MessageReaction {
  id: string
  message_id: string
  user_id: string
  emoji: string
  created_at: string
}

// Ephemeral typing indicator (broadcast — never stored in DB)
export interface TypingUser {
  user_id: string
  name: string
  avatar_url?: string | null
}

// Persisted 1-to-1 direct message (maps to `direct_messages` table)
export interface DirectMessage {
  id: string
  sender_id: string
  receiver_id: string
  message: string
  is_deleted: boolean
  created_at: string
}

// Legal document uploaded to a workspace
export interface LegalDocument {
  id: string
  workspace_id: string
  uploaded_by: string
  document_name: string
  document_url: string
  document_type: 'nda' | 'equity_agreement' | 'freelance_contract' | 'ip_assignment' | 'revenue_share' | 'other'
  description: string | null
  is_final: boolean
  created_at: string
}
