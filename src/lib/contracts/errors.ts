import { z } from "zod";

export const ErrorCodes = [
  "INVALID_REQUEST",
  "NOT_FOUND",
  "RATE_LIMITED",
  "MODEL_TIMEOUT",
  "MODEL_UNAVAILABLE",
  "INVALID_MODEL_OUTPUT",
  "VALIDATION_FAILED",
  "REVIEW_REJECTED",
  "PREVIEW_ASSEMBLY_FAILED",
  "INTERNAL_ERROR",
] as const;

export type ErrorCode = (typeof ErrorCodes)[number];

export const ErrorCodeSchema = z.enum(ErrorCodes);

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "AppError";
  }
}
