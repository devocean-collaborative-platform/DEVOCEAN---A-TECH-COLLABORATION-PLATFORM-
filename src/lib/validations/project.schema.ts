import { z } from "zod";

export const ProjectSchema = z.object({
  title: z.string().min(3).max(80),
  description: z.string().min(10).max(200),
  tech_domain: z.string().min(1, "Tech domain is required"),
  tech_stack: z.array(z.string()).min(1).max(8),
  urls: z.array(z.string().url()).optional(),
});

export type ProjectInput = z.infer<typeof ProjectSchema>;

