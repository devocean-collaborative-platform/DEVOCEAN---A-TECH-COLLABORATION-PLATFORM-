import * as z from 'zod';

export const SendRequestSchema = z.object({
  receiver_id: z.string().uuid('Invalid receiver ID'),
  workspace_option: z.enum(['new', 'existing']),
  workspace_id: z.string().uuid().optional(),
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
  if (data.workspace_option === 'existing') return !!data.workspace_id;
  return true;
}, { message: 'Workspace ID required for existing workspace', path: ['workspace_id'] })
.refine(data => {
  if (data.workspace_option === 'new') return !!data.workspace_name;
  return true;
}, { message: 'Workspace name required', path: ['workspace_name'] })
.refine(data => {
  if (data.workspace_option === 'new') return !!data.project_title;
  return true;
}, { message: 'Project title required', path: ['project_title'] })
.refine(data => {
  if (data.project_purpose === 'freelance') {
    if (!data.payment_type) return false;
    if (data.payment_type !== 'to_be_discussed' && data.payment_type !== 'revenue_share' && data.payment_type !== 'equity') {
      return !!data.payment_amount;
    }
  }
  return true;
}, { message: 'Payment details required for freelance', path: ['payment_type'] });

export type SendRequestInput = z.infer<typeof SendRequestSchema>;

export const RespondSchema = z.object({
  request_id: z.string().uuid(),
  action: z.enum(['accepted', 'rejected', 'cancelled']),
  rejection_reason: z.string().max(300).optional()
});

export type RespondInput = z.infer<typeof RespondSchema>;

