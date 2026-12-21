import { z } from "zod";
import { ErrorCodeSchema } from "./errors";

export const RunStatusSchema = z.enum([
  "running",
  "completed",
  "failed",
  "interrupted",
]);

export type RunStatus = z.infer<typeof RunStatusSchema>;

export const RunStageSchema = z.enum([
  "lead",
  "architect",
  "engineer",
  "reviewer",
  "validate",
  "save",
]);

export type RunStage = z.infer<typeof RunStageSchema>;

export const RunEventAgentSchema = z.enum([
  "lead",
  "architect",
  "engineer",
  "reviewer",
  "system",
]);

export type RunEventAgent = z.infer<typeof RunEventAgentSchema>;

export const RunEventTypeSchema = z.enum([
  "stage_started",
  "stage_completed",
  "activity",
  "message",
  "error",
]);

export type RunEventType = z.infer<typeof RunEventTypeSchema>;

export const RunEventSchema = z
  .object({
    id: z.number().int().positive(),
    runId: z.string().uuid(),
    sequence: z.number().int().nonnegative(),
    agent: RunEventAgentSchema,
    type: RunEventTypeSchema,
    title: z.string().min(1).max(300),
    detail: z.record(z.string(), z.unknown()),
    createdAt: z.string().datetime(),
  })
  .strict();

export type RunEvent = z.infer<typeof RunEventSchema>;

export const RunSchema = z
  .object({
    id: z.string().uuid(),
    projectId: z.string().uuid(),
    userMessage: z.string().min(1),
    baseVersionId: z.string().uuid().nullable(),
    status: RunStatusSchema,
    currentStage: RunStageSchema.nullable(),
    errorCode: ErrorCodeSchema.nullable(),
    errorMessage: z.string().nullable(),
    versionId: z.string().uuid().nullable(),
    createdAt: z.string().datetime(),
    updatedAt: z.string().datetime(),
    completedAt: z.string().datetime().nullable(),
    events: z.array(RunEventSchema).default([]),
  })
  .strict();

export type Run = z.infer<typeof RunSchema>;

