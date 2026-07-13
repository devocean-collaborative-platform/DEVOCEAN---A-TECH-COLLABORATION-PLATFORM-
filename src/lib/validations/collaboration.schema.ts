import * as z from 'zod';

export const SendRequestSchema = z.object({
  receiver_id: z.string().uuid('Invalid receiver ID'),
  workspace_option: z.literal('existing'),
  workspace_id: z.string().uuid('Workspace ID must be a valid UUID'),
  workspace_name: z.string().min(1).max(80).optional(),
  project_title: z.string().min(1, 'Title too short').max(100).optional(),
  project_description: z.string().min(0).max(500),
  project_purpose: z.enum([
    'freelance', 'startup', 'learning', 'open_source',
    'experience', 'hackathon', 'client_project', 'personal'
  ]),
  sender_role: z.string().min(1).max(100),
  receiver_role: z.string().min(1).max(100),
  payment_type: z.enum([
    'fixed', 'equity', 'revenue_share',
    'hourly', 'unpaid', 'to_be_discussed'
  ]).optional(),
  payment_amount: z.string().max(50).optional(),
  payment_terms: z.string().max(300).optional(),
  message: z.string().min(0).max(500),
  attached_project_id: z.string().uuid().optional()
}).refine(data => {
  // workspace_id is always required (since 'new' is no longer allowed)
  return !!data.workspace_id;
}, { message: 'An active workspace ID is required to send a collaboration request.', path: ['workspace_id'] })
;

export type SendRequestInput = z.infer<typeof SendRequestSchema>;

export const RespondSchema = z.object({
  request_id: z.string().uuid(),
  action: z.enum(['accepted', 'rejected', 'cancelled']),
  rejection_reason: z.string().max(300).optional()
});

export type RespondInput = z.infer<typeof RespondSchema>;

