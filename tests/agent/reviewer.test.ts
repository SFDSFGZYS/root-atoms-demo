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

  it("将 summary 的流式增量透传给回调", async () => {
    const onDelta = vi.fn();
    const fakeChat = vi.fn().mockImplementation(async (input) => {
      input.onDelta?.("检查实现是否满足验收标准");
      return rejectedReview;
    });

    await runReviewer(
      makeContext(),
      validLead,
      validPlan,
      validEngineer,
      fakeChat,
      onDelta
    );

    const [input] = fakeChat.mock.calls[0] as [
      { streamField?: string },
      unknown,
    ];
    expect(input.streamField).toBe("summary");
    expect(onDelta).toHaveBeenCalledWith("检查实现是否满足验收标准");
  });
});
