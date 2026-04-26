import * as z from 'zod';

export const TransferOwnershipSchema = z.object({
  new_owner_id: z.string().uuid(),
  confirmation: z.literal('TRANSFER', {
    message: "Type TRANSFER exactly to confirm"
  })
});

export type TransferOwnershipInput = z.infer<typeof TransferOwnershipSchema>;

export const RemoveMemberSchema = z.object({
  user_id: z.string().uuid(),
  reason: z.string().max(300).optional(),
  confirmation: z.literal('REMOVE', {
    message: "Type REMOVE exactly to confirm"
  })
});

export type RemoveMemberInput = z.infer<typeof RemoveMemberSchema>;

