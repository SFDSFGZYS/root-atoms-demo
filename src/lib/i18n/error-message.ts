import { ApiError } from "@/lib/client/api";
import { RunStreamError } from "@/lib/client/ndjson";
import { ErrorCodeSchema } from "@/lib/contracts/errors";
import type { AppMessages } from "./types";

export function localizeError(error: unknown, messages: AppMessages): string {
  if (error instanceof ApiError) {
    const parsed = ErrorCodeSchema.safeParse(error.code);

    if (parsed.success) {
      return messages.errors.codes[parsed.data];
    }

    return messages.errors.requestFailed(error.status);
  }

  if (error instanceof RunStreamError) {
    switch (error.code) {
      case "INVALID_JSON":
        return messages.errors.streamInvalidJson;
      case "NO_BODY":
        return messages.errors.streamUnavailable;
      case "ENDED_EARLY":
        return messages.errors.streamEndedEarly;
    }
  }

  return error instanceof Error && error.message
    ? error.message
    : messages.errors.operationFailed;
}
