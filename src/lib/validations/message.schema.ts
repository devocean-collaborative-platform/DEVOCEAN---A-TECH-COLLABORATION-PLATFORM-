import * as z from 'zod';

export const SendMessageSchema = z.object({
  id: z.string().uuid().optional(),
  workspace_id: z.string().uuid(),
  content: z.string().min(1, 'Message cannot be empty'),
  message_type: z.enum(['text', 'image', 'file', 'link']).default('text'),
  attachment_url: z.string().url().optional(),
  attachment_name: z.string().max(255).optional(),
  attachment_size: z.number().max(26214400).optional(),
  attachment_mime_type: z.string().optional(),
  link_type: z.enum([
    'github_pr', 'github_repo', 'github',
    'figma',
    'zoom', 'meet', 'teams', 'whereby',
    'loom', 'vercel',
    'youtube', 'video_call',
    'jira', 'docs', 'file',
    'meeting', 'other', 'generic'
  ]).optional(),
  link_url: z.string().url().optional(),
  reply_to_id: z.string().uuid().optional(),
  mention_user_ids: z.array(z.string().uuid()).max(20).optional(),
  description: z.string().max(1000).optional()
});

export const PollSchema = z.object({
  message_id: z.string().uuid().optional(),
  workspace_id: z.string().uuid(),
  question: z.string().min(1), // Encrypted
  options: z.array(z.string().min(1)).min(2).max(10), // Encrypted
  expires_at: z.string().datetime().optional().nullable(),
  allow_multiple: z.boolean().default(false)
});

export const EventSchema = z.object({
  event_id: z.string().uuid().optional(),
  message_id: z.string().uuid().optional(),
  workspace_id: z.string().uuid(),
  title: z.string().min(1), // Encrypted
  description: z.string().optional().nullable(), // Encrypted
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime().optional().nullable(),
  location: z.string().optional().nullable(),
  optional_message: z.string().optional().nullable() // Encrypted
});

export type SendMessageInput = z.infer<typeof SendMessageSchema>;
export type PollInput = z.infer<typeof PollSchema>;
export type EventInput = z.infer<typeof EventSchema>;

