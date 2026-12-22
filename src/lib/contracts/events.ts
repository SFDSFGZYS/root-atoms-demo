import { z } from "zod";
import { RunStageSchema, RunStatusSchema } from "./run";
import { VersionSchema } from "./version";

export const RunStreamEventSchema = z.discriminatedUnion("type", [
  z
    .object({
      type: z.literal("run"),
      runId: z.string().uuid(),
      status: RunStatusSchema,
      stage: RunStageSchema.nullable(),
    })
    .strict(),
  z
    .object({
      type: z.literal("stage"),
      agent: z.string(),
      status: z.enum(["started", "completed"]),
      title: z.string(),
    })
    .strict(),
  z
    .object({
      type: z.literal("activity"),
      agent: z.string(),
      title: z.string(),
      detail: z.record(z.string(), z.unknown()),
    })
    .strict(),
  z
    .object({
      type: z.literal("delta"),
      agent: z.string(),
      stage: z.enum(["lead", "architect", "engineer", "reviewer"]),
      content: z.string().max(8_000),
      reset: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("message"),
      agent: z.string(),
      content: z.string(),
    })
    .strict(),
  z
    .object({
      type: z.literal("version"),
      version: VersionSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal("error"),
      code: z.string(),
      stage: RunStageSchema.nullable(),
      message: z.string(),
    })
    .strict(),
]);

export type RunStreamEvent = z.infer<typeof RunStreamEventSchema>;

