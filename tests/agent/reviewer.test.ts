import { describe, expect, it, vi } from "vitest";
import { runReviewer } from "@/server/agent/reviewer";
import { ReviewerOutputSchema } from "@/server/agent/schemas";
import {
  makeContext,
  rejectedReview,
  validEngineer,
  validFiles,
  validLead,
  validPlan,
} from "./fixtures";

describe("runReviewer", () => {
  it("Reviewer 拒绝时包含 blocker issue", async () => {
    const fakeChat = vi.fn().mockResolvedValue(rejectedReview);

    const result = await runReviewer(
      makeContext({ baseFiles: validFiles }),
      validLead,
      validPlan,
      validEngineer,
      fakeChat
    );

    expect(result.approved).toBe(false);
    expect(result.issues[0].severity).toBe("blocker");

    const [input, schema] = fakeChat.mock.calls[0] as [
      { stage: string; user: string },
      unknown,
    ];
    expect(input.stage).toBe("reviewer");
    expect(input.user).toContain(validEngineer.changeSummary);
    expect(schema).toBe(ReviewerOutputSchema);
  });
});
