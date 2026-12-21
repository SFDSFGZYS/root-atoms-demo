import { z } from "zod";

export const CreateProjectRequestSchema = z
  .object({
    prompt: z.string().trim().min(1).max(4000),
    name: z.string().trim().max(80).nullable().default(null),
  })
  .strict();

export type CreateProjectRequest = z.infer<typeof CreateProjectRequestSchema>;

export const CreateRunRequestSchema = z
  .object({
    prompt: z.string().trim().min(1).max(4000),
    baseVersionId: z.string().uuid().nullable().default(null),
  })
  .strict();

export type CreateRunRequest = z.infer<typeof CreateRunRequestSchema>;

export const RenameProjectRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
  })
  .strict();

export type RenameProjectRequest = z.infer<typeof RenameProjectRequestSchema>;
