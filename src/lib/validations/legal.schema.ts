import * as z from 'zod';

export const UploadLegalDocumentSchema = z.object({
  workspace_id: z.string().uuid(),
  document_name: z.string().min(3).max(255),
  document_url: z.string().url(),
  document_type: z.enum([
    'nda', 'equity_agreement', 'freelance_contract',
    'ip_assignment', 'revenue_share', 'other'
  ]),
  description: z.string().max(500).optional()
});

export type UploadLegalDocumentInput = z.infer<typeof UploadLegalDocumentSchema>;

