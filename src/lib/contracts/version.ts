import { z } from "zod";

export const GeneratedFilesSchema = z
  .object({
    "index.html": z.string().min(1),
    "styles.css": z.string(),
    "app.js": z.string(),
  })
  .strict();

export type GeneratedFiles = z.infer<typeof GeneratedFilesSchema>;

export const VersionSchema = z
  .object({
    id: z.string().uuid(),
    projectId: z.string().uuid(),
    number: z.number().int().positive(),
    title: z.string().min(1).max(80),
    summary: z.string().min(1).max(1000),
    parentVersionId: z.string().uuid().nullable(),
    files: GeneratedFilesSchema,
    sourceRunId: z.string().uuid().nullable(),
    createdAt: z.string().datetime(),
  })
  .strict();

export type Version = z.infer<typeof VersionSchema>;

export const VersionSummarySchema = z
  .object({
    id: z.string().uuid(),
    number: z.number().int().positive(),
    title: z.string().min(1).max(80),
    summary: z.string().min(1).max(1000),
    createdAt: z.string().datetime(),
  })
  .strict();

export type VersionSummary = z.infer<typeof VersionSummarySchema>;

