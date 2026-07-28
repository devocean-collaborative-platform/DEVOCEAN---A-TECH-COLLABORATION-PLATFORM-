export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      client_profiles: {
        Row: {
          about: string | null
          avatar_url: string | null
          avg_developer_rating: number | null
          banner_url: string | null
          company_name: string | null
          company_size: string | null
          company_website: string | null
          created_at: string
          display_name: string
          github_url: string | null
          id: string
          industry: string | null
          is_hiring: boolean
          is_verified: boolean
          linkedin_url: string | null
          location: string | null
          position_in_company: string | null
          profile_visibility: string
          tagline: string | null
          timezone: string
          total_approved: number
          total_completed: number
          total_posts: number
          twitter_url: string | null
          updated_at: string
          user_id: string
          verification_status: string | null
          verification_type: string | null
          verified_at: string | null
        }
        Insert: {
          about?: string | null
          avatar_url?: string | null
          avg_developer_rating?: number | null
          banner_url?: string | null
          company_name?: string | null
          company_size?: string | null
          company_website?: string | null
          created_at?: string
          display_name: string
          github_url?: string | null
          id?: string
          industry?: string | null
          is_hiring?: boolean
          is_verified?: boolean
          linkedin_url?: string | null
          location?: string | null
          position_in_company?: string | null
          profile_visibility?: string
          tagline?: string | null
          timezone?: string
          total_approved?: number
          total_completed?: number
          total_posts?: number
          twitter_url?: string | null
          updated_at?: string
          user_id: string
          verification_status?: string | null
          verification_type?: string | null
          verified_at?: string | null
        }
        Update: {
          about?: string | null
          avatar_url?: string | null
          avg_developer_rating?: number | null
          banner_url?: string | null
          company_name?: string | null
          company_size?: string | null
          company_website?: string | null
          created_at?: string
          display_name?: string
          github_url?: string | null
          id?: string
          industry?: string | null
          is_hiring?: boolean
          is_verified?: boolean
          linkedin_url?: string | null
          location?: string | null
          position_in_company?: string | null
          profile_visibility?: string
          tagline?: string | null
          timezone?: string
          total_approved?: number
          total_completed?: number
          total_posts?: number
          twitter_url?: string | null
          updated_at?: string
          user_id?: string
          verification_status?: string | null
          verification_type?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      hiring_posts: {
        Row: {
          approved_at: string | null
          approved_developer_id: string | null
          approved_proposal_id: string | null
          budget_currency: string
          budget_max: number | null
          budget_min: number | null
          budget_type: string | null
          client_id: string
          created_at: string
          expires_at: string
          full_description: string | null
          id: string
          like_count: number
          proposal_count: number
          proposals_auto_delete_at: string | null
          required_skills: string[]
          short_summary: string
          status: string
          title: string
          updated_at: string
          view_count: number
          project_deadline: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_developer_id?: string | null
          approved_proposal_id?: string | null
          budget_currency?: string
          budget_max?: number | null
          budget_min?: number | null
          budget_type?: string | null
          client_id: string
          created_at?: string
          expires_at: string
          full_description?: string | null
          id?: string
          like_count?: number
          proposal_count?: number
          proposals_auto_delete_at?: string | null
          required_skills?: string[] | null
          short_summary: string
          status?: string
          title: string
          updated_at?: string
          view_count?: number
          project_deadline?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_developer_id?: string | null
          approved_proposal_id?: string | null
          budget_currency?: string
          budget_max?: number | null
          budget_min?: number | null
          budget_type?: string | null
          client_id?: string
          created_at?: string
          expires_at?: string
          full_description?: string | null
          id?: string
          like_count?: number
          proposal_count?: number
          proposals_auto_delete_at?: string | null
          required_skills?: string[] | null
          short_summary?: string
          status?: string
          title?: string
          updated_at?: string
          view_count?: number
          project_deadline?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hiring_posts_approved_developer_id_fkey"
            columns: ["approved_developer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hiring_posts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      developer_proposals: {
        Row: {
          id: string
          post_id: string
          developer_id: string
          expertise_summary: string
          what_i_will_build: string
          relevant_experience: string | null
          timeline_days: number
          budget_expectation: number | null
          budget_currency: string
          budget_notes: string | null
          tech_stack_for_this: string[] | null
          status: string
          client_note: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          post_id: string
          developer_id: string
          expertise_summary: string
          what_i_will_build: string
          relevant_experience?: string | null
          timeline_days: number
          budget_expectation?: number | null
          budget_currency?: string
          budget_notes?: string | null
          tech_stack_for_this?: string[] | null
          status?: string
          client_note?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          post_id?: string
          developer_id?: string
          expertise_summary?: string
          what_i_will_build?: string
          relevant_experience?: string | null
          timeline_days?: number
          budget_expectation?: number | null
          budget_currency?: string
          budget_notes?: string | null
          tech_stack_for_this?: string[] | null
          status?: string
          client_note?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "developer_proposals_developer_id_fkey"
            columns: ["developer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "developer_proposals_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "hiring_posts"
            referencedColumns: ["id"]
          }
        ]
      }
      hiring_post_likes: {
        Row: {
          id: string
          post_id: string
          user_id: string
          created_at: string
        }
        Insert: {
          id?: string
          post_id: string
          user_id: string
          created_at?: string
        }
        Update: {
          id?: string
          post_id?: string
          user_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hiring_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "hiring_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hiring_post_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          }
        ]
      }
      event_responses: {
        Row: {
          created_at: string | null
          event_id: string
          id: string
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          event_id: string
          id?: string
          status: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          event_id?: string
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_responses_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "meeting_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      meeting_events: {
        Row: {
          created_at: string | null
          created_by: string
          description: string | null
          ends_at: string | null
          id: string
          location: string | null
          message_id: string | null
          starts_at: string
          title: string
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          created_by: string
          description?: string | null
          ends_at?: string | null
          id?: string
          location?: string | null
          message_id?: string | null
          starts_at: string
          title: string
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          location?: string | null
          message_id?: string | null
          starts_at?: string
          title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meeting_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_events_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meeting_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_options: {
        Row: {
          created_at: string | null
          id: string
          option_text: string
          poll_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          option_text: string
          poll_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          option_text?: string
          poll_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_responses: {
        Row: {
          created_at: string | null
          id: string
          option_id: string
          poll_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          option_id: string
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          option_id?: string
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_responses_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_responses_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          allow_multiple: boolean | null
          created_at: string | null
          created_by: string
          expires_at: string | null
          id: string
          message_id: string | null
          question: string
          workspace_id: string
        }
        Insert: {
          allow_multiple?: boolean | null
          created_at?: string | null
          created_by: string
          expires_at?: string | null
          id?: string
          message_id?: string | null
          question: string
          workspace_id: string
        }
        Update: {
          allow_multiple?: boolean | null
          created_at?: string | null
          created_by?: string
          expires_at?: string | null
          id?: string
          message_id?: string | null
          question?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polls_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polls_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      collaboration_requests: {
        Row: {
          attached_project_id: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          message: string
          payout_amount: string | null
          payout_terms: string | null
          payout_type: string | null
          project_description: string | null
          receiver_id: string
          rejection_reason: string | null
          role_needed: string
          sender_id: string
          sender_role: string
          status: string | null
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          attached_project_id?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          message: string
          project_description?: string | null
          receiver_id: string
          rejection_reason?: string | null
          role_needed: string
          sender_id: string
          sender_role: string
          status?: string | null
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          attached_project_id?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          message?: string
          project_description?: string | null
          receiver_id?: string
          rejection_reason?: string | null
          role_needed?: string
          sender_id?: string
          sender_role?: string
          status?: string | null
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaboration_requests_attached_project_id_fkey"
            columns: ["attached_project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_requests_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      collaboration_reviews: {
        Row: {
          comment: string | null
          communication: number
          created_at: string | null
          id: string
          overall_rating: number
          reliability: number
          reviewed_id: string
          reviewer_id: string
          teamwork: number
          technical_skill: number
          transparency: number
          workspace_id: string
        }
        Insert: {
          comment?: string | null
          communication: number
          created_at?: string | null
          id?: string
          overall_rating: number
          reliability: number
          reviewed_id: string
          reviewer_id: string
          teamwork: number
          technical_skill: number
          transparency: number
          workspace_id: string
        }
        Update: {
          comment?: string | null
          communication?: number
          created_at?: string | null
          id?: string
          overall_rating?: number
          reliability?: number
          reviewed_id?: string
          reviewer_id?: string
          teamwork?: number
          technical_skill?: number
          transparency?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collaboration_reviews_reviewed_id_fkey"
            columns: ["reviewed_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collaboration_reviews_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      discussion_threads: {
        Row: {
          body: string | null
          created_at: string | null
          created_by: string
          id: string
          is_resolved: boolean | null
          reply_count: number | null
          resolved_at: string | null
          title: string
          workspace_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string | null
          created_by: string
          id?: string
          is_resolved?: boolean | null
          reply_count?: number | null
          resolved_at?: string | null
          title: string
          workspace_id: string
        }
        Update: {
          body?: string | null
          created_at?: string | null
          created_by?: string
          id?: string
          is_resolved?: boolean | null
          reply_count?: number | null
          resolved_at?: string | null
          title?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussion_threads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_threads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          created_at: string | null
          id: string
          is_deleted: boolean | null
          is_encrypted: boolean | null
          is_pinned: boolean | null
          link_type: string | null
          link_url: string | null
          message_type: string | null
          attachment_url: string | null
          attachment_name: string | null
          attachment_size: number | null
          attachment_mime_type: string | null
          mention_user_ids: string[] | null
          is_system_message: boolean | null
          reply_to_id: string | null
          sender_id: string
          workspace_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_encrypted?: boolean | null
          is_pinned?: boolean | null
          link_type?: string | null
          link_url?: string | null
          message_type?: string | null
          attachment_url?: string | null
          attachment_name?: string | null
          attachment_size?: number | null
          attachment_mime_type?: string | null
          mention_user_ids?: string[] | null
          is_system_message?: boolean | null
          reply_to_id?: string | null
          sender_id: string
          workspace_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_encrypted?: boolean | null
          is_pinned?: boolean | null
          link_type?: string | null
          link_url?: string | null
          message_type?: string | null
          attachment_url?: string | null
          attachment_name?: string | null
          attachment_size?: number | null
          attachment_mime_type?: string | null
          mention_user_ids?: string[] | null
          is_system_message?: boolean | null
          reply_to_id?: string | null
          sender_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_data: Json | null
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          read_at: string | null
          reference_id: string | null
          reference_type: string | null
          sender_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          action_data?: Json | null
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          read_at?: string | null
          reference_id?: string | null
          reference_type?: string | null
          sender_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          action_data?: Json | null
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          read_at?: string | null
          reference_id?: string | null
          reference_type?: string | null
          sender_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      open_source_contributions: {
        Row: {
          contributed_at: string | null
          contribution_type: string
          created_at: string | null
          description: string | null
          id: string
          repo_name: string
          repo_url: string
          user_id: string
        }
        Insert: {
          contributed_at?: string | null
          contribution_type: string
          created_at?: string | null
          description?: string | null
          id?: string
          repo_name: string
          repo_url: string
          user_id: string
        }
        Update: {
          contributed_at?: string | null
          contribution_type?: string
          created_at?: string | null
          description?: string | null
          id?: string
          repo_name?: string
          repo_url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "open_source_contributions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      opinion_comments: {
        Row: {
          body: string
          created_at: string | null
          id: string
          is_deleted: boolean | null
          like_count: number | null
          opinion_id: string
          parent_id: string | null
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string | null
          id?: string
          is_deleted?: boolean | null
          like_count?: number | null
          opinion_id: string
          parent_id?: string | null
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string | null
          id?: string
          is_deleted?: boolean | null
          like_count?: number | null
          opinion_id?: string
          parent_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opinion_comments_opinion_id_fkey"
            columns: ["opinion_id"]
            isOneToOne: false
            referencedRelation: "opinions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opinion_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "opinion_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opinion_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      opinion_comment_likes: {
        Row: {
          created_at: string | null
          id: string
          comment_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          comment_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          comment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opinion_comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "opinion_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opinion_comment_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      opinion_hashtags: {
        Row: {
          created_at: string | null
          hashtag: string
          id: string
          opinion_id: string
        }
        Insert: {
          created_at?: string | null
          hashtag: string
          id?: string
          opinion_id: string
        }
        Update: {
          created_at?: string | null
          hashtag?: string
          id?: string
          opinion_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opinion_hashtags_opinion_id_fkey"
            columns: ["opinion_id"]
            isOneToOne: false
            referencedRelation: "opinions"
            referencedColumns: ["id"]
          },
        ]
      }
      opinion_likes: {
        Row: {
          created_at: string | null
          id: string
          opinion_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          opinion_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          opinion_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opinion_likes_opinion_id_fkey"
            columns: ["opinion_id"]
            isOneToOne: false
            referencedRelation: "opinions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opinion_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      opinion_saves: {
        Row: {
          created_at: string
          id: string
          opinion_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          opinion_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          opinion_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opinion_saves_opinion_id_fkey"
            columns: ["opinion_id"]
            isOneToOne: false
            referencedRelation: "opinions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opinion_saves_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      opinions: {
        Row: {
          body: string
          comment_count: number | null
          created_at: string | null
          id: string
          image_urls: string[] | null
          is_edited: boolean | null
          like_count: number | null
          link_titles: string[] | null
          link_urls: string[] | null
          title: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          body: string
          comment_count?: number | null
          created_at?: string | null
          id?: string
          image_urls?: string[] | null
          is_edited?: boolean | null
          like_count?: number | null
          link_titles?: string[] | null
          link_urls?: string[] | null
          title?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          body?: string
          comment_count?: number | null
          created_at?: string | null
          id?: string
          image_urls?: string[] | null
          is_edited?: boolean | null
          like_count?: number | null
          link_titles?: string[] | null
          link_urls?: string[] | null
          title?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opinions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ownership_transfers: {
        Row: {
          from_user_id: string
          id: string
          to_user_id: string
          transfer_reason: string | null
          transfer_type: string
          transferred_at: string | null
          workspace_id: string
        }
        Insert: {
          from_user_id: string
          id?: string
          to_user_id: string
          transfer_reason?: string | null
          transfer_type?: string
          transferred_at?: string | null
          workspace_id: string
        }
        Update: {
          from_user_id?: string
          id?: string
          to_user_id?: string
          transfer_reason?: string | null
          transfer_type?: string
          transferred_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ownership_transfers_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_transfers_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_transfers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ownership_reclaim_requests: {
        Row: {
          created_at: string
          current_owner_id: string
          id: string
          message: string | null
          requester_id: string
          responded_at: string | null
          status: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          current_owner_id: string
          id?: string
          message?: string | null
          requester_id: string
          responded_at?: string | null
          status?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          current_owner_id?: string
          id?: string
          message?: string | null
          requester_id?: string
          responded_at?: string | null
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ownership_reclaim_requests_current_owner_id_fkey"
            columns: ["current_owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_reclaim_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ownership_reclaim_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          collab_notif: boolean | null
          email_notif: boolean | null
          id: string
          message_notif: boolean | null
          show_email: boolean | null
          show_status: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          collab_notif?: boolean | null
          email_notif?: boolean | null
          id?: string
          message_notif?: boolean | null
          show_email?: boolean | null
          show_status?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          collab_notif?: boolean | null
          email_notif?: boolean | null
          id?: string
          message_notif?: boolean | null
          show_email?: boolean | null
          show_status?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      project_likes: {
        Row: {
          created_at: string | null
          id: string
          project_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_likes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      project_tech_stack: {
        Row: {
          id: string
          project_id: string
          subdomain: string | null
          tech: string
        }
        Insert: {
          id?: string
          project_id: string
          subdomain?: string | null
          tech: string
        }
        Update: {
          id?: string
          project_id?: string
          subdomain?: string | null
          tech?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_tech_stack_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          challenge_note: string | null
          created_at: string | null
          description: string
          detailed_desc: string | null
          github_url: string | null
          id: string
          image_url: string | null
          is_open_source: boolean | null
          like_count: number | null
          live_url: string | null
          project_type: string | null
          tech_domain: string
          tech_profession: string | null
          title: string
          updated_at: string | null
          user_id: string
          view_count: number | null
          what_i_learned: string | null
        }
        Insert: {
          challenge_note?: string | null
          created_at?: string | null
          description: string
          detailed_desc?: string | null
          github_url?: string | null
          id?: string
          image_url?: string | null
          is_open_source?: boolean | null
          like_count?: number | null
          live_url?: string | null
          project_type?: string | null
          tech_domain: string
          tech_profession?: string | null
          title: string
          updated_at?: string | null
          user_id: string
          view_count?: number | null
          what_i_learned?: string | null
        }
        Update: {
          challenge_note?: string | null
          created_at?: string | null
          description?: string
          detailed_desc?: string | null
          github_url?: string | null
          id?: string
          image_url?: string | null
          is_open_source?: boolean | null
          like_count?: number | null
          live_url?: string | null
          project_type?: string | null
          tech_domain?: string
          tech_profession?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
          view_count?: number | null
          what_i_learned?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_profiles: {
        Row: {
          created_at: string | null
          id: string
          saved_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          saved_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          saved_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_profiles_saved_id_fkey"
            columns: ["saved_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      search_index: {
        Row: {
          entity_id: string
          entity_type: string
          id: string
          profession: string | null
          search_text: unknown
          tech_domain: string | null
          updated_at: string | null
        }
        Insert: {
          entity_id: string
          entity_type: string
          id?: string
          profession?: string | null
          search_text?: unknown
          tech_domain?: string | null
          updated_at?: string | null
        }
        Update: {
          entity_id?: string
          entity_type?: string
          id?: string
          profession?: string | null
          search_text?: unknown
          tech_domain?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      shared_links: {
        Row: {
          created_at: string | null
          id: string
          link_type: string | null
          message_id: string | null
          shared_by: string
          title: string | null
          url: string
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          link_type?: string | null
          message_id?: string | null
          shared_by: string
          title?: string | null
          url: string
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          link_type?: string | null
          message_id?: string | null
          shared_by?: string
          title?: string | null
          url?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_links_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_links_shared_by_fkey"
            columns: ["shared_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_links_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      thread_replies: {
        Row: {
          content: string
          created_at: string | null
          id: string
          is_deleted: boolean | null
          sender_id: string
          thread_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          is_deleted?: boolean | null
          sender_id: string
          thread_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          is_deleted?: boolean | null
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thread_replies_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thread_replies_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "discussion_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      user_follows: {
        Row: {
          id: string
          follower_id: string
          following_id: string
          created_at: string | null
        }
        Insert: {
          id?: string
          follower_id: string
          following_id: string
          created_at?: string | null
        }
        Update: {
          id?: string
          follower_id?: string
          following_id?: string
          created_at?: string | null
        }
        Relationships: []
      }
      user_certificates: {
        Row: {
          created_at: string | null
          description: string | null
          duration: string | null
          id: string
          image_url: string | null
          issued_at: string | null
          issuer: string | null
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          duration?: string | null
          id?: string
          image_url?: string | null
          issued_at?: string | null
          issuer?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          duration?: string | null
          id?: string
          image_url?: string | null
          issued_at?: string | null
          issuer?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_certificates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_education: {
        Row: {
          created_at: string | null
          degree: string | null
          end_year: number | null
          field: string | null
          id: string
          institution: string
          is_current: boolean | null
          start_year: number | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          degree?: string | null
          end_year?: number | null
          field?: string | null
          id?: string
          institution: string
          is_current?: boolean | null
          start_year?: number | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          degree?: string | null
          end_year?: number | null
          field?: string | null
          id?: string
          institution?: string
          is_current?: boolean | null
          start_year?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_education_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_experience: {
        Row: {
          company: string
          created_at: string | null
          description: string | null
          end_date: string | null
          id: string
          is_current: boolean | null
          role: string
          start_date: string
          user_id: string
          tech_stack: string[] | null
        }
        Insert: {
          company: string
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean | null
          role: string
          start_date: string
          user_id: string
          tech_stack?: string[] | null
        }
        Update: {
          company?: string
          created_at?: string | null
          description?: string | null
          end_date?: string | null
          id?: string
          is_current?: boolean | null
          role?: string
          start_date?: string
          user_id?: string
          tech_stack?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "user_experience_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_hobbies: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          link_url: string | null
          title: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          link_url?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          link_url?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_hobbies_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_languages: {
        Row: {
          created_at: string | null
          id: string
          language: string
          proficiency: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          language: string
          proficiency: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          language?: string
          proficiency?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_languages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_skills: {
        Row: {
          category: string | null
          created_at: string | null
          id: string
          proficiency: string | null
          skill: string
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          id?: string
          proficiency?: string | null
          skill: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          id?: string
          proficiency?: string | null
          skill?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_skills_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_team_projects: {
        Row: {
          created_at: string | null
          description: string | null
          github_url: string | null
          id: string
          is_active: boolean | null
          live_url: string | null
          project_name: string
          team_name: string
          tech_domain: string | null
          user_id: string
          user_role: string
          what_i_learned: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          github_url?: string | null
          id?: string
          is_active?: boolean | null
          live_url?: string | null
          project_name: string
          team_name: string
          tech_domain?: string | null
          user_id: string
          user_role: string
          what_i_learned?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          github_url?: string | null
          id?: string
          is_active?: boolean | null
          live_url?: string | null
          project_name?: string
          team_name?: string
          tech_domain?: string | null
          user_id?: string
          user_role?: string
          what_i_learned?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_team_projects_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_team_projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      user_tech_stack: {
        Row: {
          created_at: string | null
          id: string
          proficiency: string | null
          subdomain: string | null
          tech: string
          tech_domain: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          proficiency?: string | null
          subdomain?: string | null
          tech: string
          tech_domain?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          proficiency?: string | null
          subdomain?: string | null
          tech?: string
          tech_domain?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_tech_stack_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          about: string | null
          avatar_url: string | null
          clerk_id: string
          collab_count: number | null
          created_at: string | null
          current_status: string
          email: string
          full_name: string
          github_url: string | null
          github_username: string | null
          github_stars: number | null
          github_contributions: number | null
          github_verified: boolean | null
          id: string
          is_active: boolean | null
          is_suspended: boolean | null
          is_verified: boolean | null
          is_banned: boolean | null
          last_active_at: string | null
          linkedin_url: string | null
          onboarding_done: boolean | null
          overall_rating: number | null
          portfolio_url: string | null
          primary_domain: string | null
          primary_profession: string | null
          profile_complete: number | null
          response_rate: number | null
          review_count: number | null
          subscription_tier: string | null
          tagline: string | null
          twitter_url: string | null
          updated_at: string | null
          username: string
          user_role: string
          role_selected_at: string | null
          role_locked: boolean
        }
        Insert: {
          about?: string | null
          avatar_url?: string | null
          clerk_id: string
          collab_count?: number | null
          created_at?: string | null
          current_status?: string
          email: string
          full_name: string
          github_url?: string | null
          github_username?: string | null
          github_stars?: number | null
          github_contributions?: number | null
          github_verified?: boolean | null
          id?: string
          is_active?: boolean | null
          is_suspended?: boolean | null
          is_verified?: boolean | null
          is_banned?: boolean | null
          last_active_at?: string | null
          linkedin_url?: string | null
          onboarding_done?: boolean | null
          overall_rating?: number | null
          portfolio_url?: string | null
          primary_domain?: string | null
          primary_profession?: string | null
          profile_complete?: number | null
          response_rate?: number | null
          review_count?: number | null
          subscription_tier?: string | null
          tagline?: string | null
          twitter_url?: string | null
          updated_at?: string | null
          username: string
          user_role?: string
          role_selected_at?: string | null
          role_locked?: boolean
        }
        Update: {
          about?: string | null
          avatar_url?: string | null
          clerk_id?: string
          collab_count?: number | null
          created_at?: string | null
          current_status?: string
          email?: string
          full_name?: string
          github_url?: string | null
          github_username?: string | null
          github_stars?: number | null
          github_contributions?: number | null
          github_verified?: boolean | null
          id?: string
          is_active?: boolean | null
          is_suspended?: boolean | null
          is_verified?: boolean | null
          is_banned?: boolean | null
          last_active_at?: string | null
          linkedin_url?: string | null
          onboarding_done?: boolean | null
          overall_rating?: number | null
          portfolio_url?: string | null
          primary_domain?: string | null
          primary_profession?: string | null
          profile_complete?: number | null
          response_rate?: number | null
          review_count?: number | null
          subscription_tier?: string | null
          tagline?: string | null
          twitter_url?: string | null
          updated_at?: string | null
          username?: string
          user_role?: string
          role_selected_at?: string | null
          role_locked?: boolean
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          id: string
          joined_at: string | null
          payout_amount: string | null
          payout_terms: string | null
          payout_type: string | null
          removal_reason: string | null
          removal_scheduled_at: string | null
          removed_by: string | null
          role: string | null
          status: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          id?: string
          joined_at?: string | null
          removal_reason?: string | null
          removal_scheduled_at?: string | null
          removed_by?: string | null
          role?: string | null
          status?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          id?: string
          joined_at?: string | null
          removal_reason?: string | null
          removal_scheduled_at?: string | null
          removed_by?: string | null
          role?: string | null
          status?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_milestones: {
        Row: {
          created_at: string | null
          created_by: string
          description: string | null
          id: string
          signed_off_by: string | null
          status: string
          title: string
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          created_by: string
          description?: string | null
          id?: string
          signed_off_by?: string | null
          status?: string
          title: string
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string
          description?: string | null
          id?: string
          signed_off_by?: string | null
          status?: string
          title?: string
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_milestones_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_milestones_signed_off_by_fkey"
            columns: ["signed_off_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_milestones_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          compensation_terms: string | null
          created_at: string | null
          created_by: string
          description: string | null
          github_repo_url: string | null
          id: string
          last_message_at: string | null
          link_count: number | null
          message_count: number | null
          name: string
          owner_last_active: string | null
          poll_count: number | null
          event_count: number | null
          project_type: string
          tech_domain: string
          terms_locked: boolean | null
          terms_locked_at: string | null
          thread_count: number | null
          workspace_status: string | null
        }
        Insert: {
          compensation_terms?: string | null
          created_at?: string | null
          created_by: string
          description?: string | null
          github_repo_url?: string | null
          id?: string
          last_message_at?: string | null
          link_count?: number | null
          message_count?: number | null
          name: string
          owner_last_active?: string | null
          poll_count?: number | null
          event_count?: number | null
          project_type: string
          tech_domain: string
          terms_locked?: boolean | null
          terms_locked_at?: string | null
          thread_count?: number | null
          workspace_status?: string | null
        }
        Update: {
          compensation_terms?: string | null
          created_at?: string | null
          created_by?: string
          description?: string | null
          github_repo_url?: string | null
          id?: string
          last_message_at?: string | null
          link_count?: number | null
          message_count?: number | null
          name?: string
          owner_last_active?: string | null
          poll_count?: number | null
          event_count?: number | null
          project_type?: string
          tech_domain?: string
          terms_locked?: boolean | null
          terms_locked_at?: string | null
          thread_count?: number | null
          workspace_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_reviews: {
        Row: {
          id: string
          user_id: string
          review_text: string
          feedback_text: string | null
          rating: number
          status: string
          admin_note: string | null
          reviewed_by: string | null
          reviewed_at: string | null
          is_featured: boolean
          session_id: string | null
          platform_version: string | null
          user_agent: string | null
          review_date: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          review_text: string
          feedback_text?: string | null
          rating: number
          status?: string
          admin_note?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          is_featured?: boolean
          session_id?: string | null
          platform_version?: string | null
          user_agent?: string | null
          review_date?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          review_text?: string
          feedback_text?: string | null
          rating?: number
          status?: string
          admin_note?: string | null
          reviewed_by?: string | null
          reviewed_at?: string | null
          is_featured?: boolean
          session_id?: string | null
          platform_version?: string | null
          user_agent?: string | null
          review_date?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_review_sessions: {
        Row: {
          id: string
          user_id: string
          session_token: string
          popup_shown: boolean
          popup_shown_at: string | null
          review_submitted: boolean
          review_id: string | null
          popup_dismissed: boolean
          dismissed_at: string | null
          created_at: string
          expires_at: string
        }
        Insert: {
          id?: string
          user_id: string
          session_token: string
          popup_shown?: boolean
          popup_shown_at?: string | null
          review_submitted?: boolean
          review_id?: string | null
          popup_dismissed?: boolean
          dismissed_at?: string | null
          created_at?: string
          expires_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          session_token?: string
          popup_shown?: boolean
          popup_shown_at?: string | null
          review_submitted?: boolean
          review_id?: string | null
          popup_dismissed?: boolean
          dismissed_at?: string | null
          created_at?: string
          expires_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_review_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_accounts: {
        Row: {
          id: string
          user_id: string
          admin_level: string
          permissions: Json
          created_by: string | null
          is_active: boolean
          last_login_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          admin_level?: string
          permissions?: Json
          created_by?: string | null
          is_active?: boolean
          last_login_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          admin_level?: string
          permissions?: Json
          created_by?: string | null
          is_active?: boolean
          last_login_at?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_action_log: {
        Row: {
          id: string
          admin_id: string
          action_type: string
          target_type: string
          target_id: string
          details: Json | null
          ip_address: string | null
          created_at: string
        }
        Insert: {
          id?: string
          admin_id: string
          action_type: string
          target_type: string
          target_id: string
          details?: Json | null
          ip_address?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          admin_id?: string
          action_type?: string
          target_type?: string
          target_id?: string
          details?: Json | null
          ip_address?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_action_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_review_stats: {
        Row: {
          id: string
          total_reviews: number
          approved_reviews: number
          average_rating: number
          five_star_count: number
          four_star_count: number
          three_star_count: number
          two_star_count: number
          one_star_count: number
          updated_at: string
        }
        Insert: {
          id?: string
          total_reviews?: number
          approved_reviews?: number
          average_rating?: number
          five_star_count?: number
          four_star_count?: number
          three_star_count?: number
          two_star_count?: number
          one_star_count?: number
          updated_at?: string
        }
        Update: {
          id?: string
          total_reviews?: number
          approved_reviews?: number
          average_rating?: number
          five_star_count?: number
          four_star_count?: number
          three_star_count?: number
          two_star_count?: number
          one_star_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      workspace_activity: {
        Row: {
          created_at: string | null
          id: string
          metadata: Json | null
          type: string
          user_avatar: string | null
          user_name: string
          workspace_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          type: string
          user_avatar?: string | null
          user_name: string
          workspace_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          type?: string
          user_avatar?: string | null
          user_name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_activity_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      current_user_id: { Args: never; Returns: string }
      is_admin: { Args: never; Returns: boolean }
      is_workspace_member: {
        Args: { p_workspace_id: string }
        Returns: boolean
      }
      is_workspace_owner: { Args: { p_workspace_id: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

