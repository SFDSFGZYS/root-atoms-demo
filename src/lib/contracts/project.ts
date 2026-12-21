import { z } from "zod";

export const ProjectSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().min(1).max(80),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();

export type Project = z.infer<typeof ProjectSchema>;
