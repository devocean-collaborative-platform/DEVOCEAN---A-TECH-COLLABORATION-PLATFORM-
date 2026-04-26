import { z } from "zod";

export const ReviewSchema = z.object({
  communication_rating: z.number().int().min(1).max(5),
  technical_rating: z.number().int().min(1).max(5),
  reliability_rating: z.number().int().min(1).max(5),
  collaboration_rating: z.number().int().min(1).max(5),
  overall_rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

export type ReviewInput = z.infer<typeof ReviewSchema>;

