import { z } from "zod";
import { RunSchema, RunStatusSchema } from "./run";
import { VersionSchema } from "./version";

export const ProjectSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().min(1).max(80),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
  })
  .strict();

export type Project = z.infer<typeof ProjectSchema>;

export const ProjectSummarySchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().min(1).max(80),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
    latestVersion: z
      .object({
        number: z.number().int().positive(),
        title: z.string().min(1).max(80),
      })
      .strict()
      .nullable(),
    latestRunStatus: RunStatusSchema.nullable(),
  })
  .strict();

export type ProjectSummary = z.infer<typeof ProjectSummarySchema>;

export const ProjectDetailSchema = z
  .object({
    project: ProjectSchema,
    versions: z.array(VersionSchema),
    runs: z.array(RunSchema),
  })
  .strict();

export type ProjectDetail = z.infer<typeof ProjectDetailSchema>;
