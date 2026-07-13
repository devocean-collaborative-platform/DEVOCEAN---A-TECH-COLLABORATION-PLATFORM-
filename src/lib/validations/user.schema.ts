import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// UpdateUserSchema
// Covers every editable field on the `users` table row.
// Read-only fields (id, clerk_id, email, collab_count, overall_rating, etc.)
// are intentionally excluded — those are managed by triggers or Clerk webhooks.
// ─────────────────────────────────────────────────────────────────────────────

const urlField = z
  .string()
  .url('Must be a valid URL')
  .max(300)
  .optional()
  .or(z.literal('').transform(() => null))     // treat empty string as null
  .nullable()

export const UpdateUserSchema = z
  .object({
    // Core identity
    full_name:          z.string().min(2).max(100).optional(),
    username:           z
      .string()
      .min(3)
      .max(30)
      .regex(/^[a-z0-9_-]+$/, 'Only lowercase letters, numbers, _ or -')
      .optional(),
    tagline:            z.string().max(250).optional().nullable(),
    about:              z.string().max(500).optional().nullable(),

    // Domain & status
    primary_domain:     z.string().min(1).max(80).optional().nullable(),
    primary_profession: z.string().min(1).max(80).optional().nullable(),
    current_status: z
      .enum(['student', 'fresher', 'experienced', 'freelancer', 'founder', 'open_to_work'])
      .optional(),

    // Social & portfolio links
    github_url:    urlField,
    linkedin_url:  urlField,
    portfolio_url: urlField,
    twitter_url:   urlField,

    // Avatar
    avatar_url: z.string().url().max(500).optional().nullable(),

    // Privacy Controls
    is_profile_public:   z.boolean().optional(),
    show_email_publicly: z.boolean().optional(),
  })
  .strict()                   // reject unknown / non-whitelisted keys
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: 'Request body must contain at least one field to update' }
  )

export type UpdateUserInput = z.infer<typeof UpdateUserSchema>

