import { z } from "zod";

export const OpinionSchema = z.object({
  title: z.string().max(120).optional(),
  body: z.string().min(20).max(3000),
  image_urls: z.array(z.string().url()).max(4).optional(),
  link_urls: z.array(z.string().url()).max(3).optional(),
  hashtags: z.array(z.string()).max(8).optional(),
});

export type OpinionInput = z.infer<typeof OpinionSchema>;

