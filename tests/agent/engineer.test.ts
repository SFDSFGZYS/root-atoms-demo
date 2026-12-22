import { describe, expect, it, vi } from "vitest";
import { runEngineer } from "@/server/agent/engineer";
import { EngineerOutputSchema } from "@/server/agent/schemas";
import { makeContext, validFiles, validLead, validPlan, validEngineer } from "./fixtures";

describe("runEngineer", () => {
  it("返回完整三文件", async () => {
    const fakeChat = vi.fn().mockResolvedValue(validEngineer);

    const result = await runEngineer(
      makeContext({ baseFiles: validFiles }),
      validLead,
      validPlan,
      [],
      fakeChat
    );

    expect(result.files).toHaveLength(3);

    const [input, schema] = fakeChat.mock.calls[0] as [
      { stage: string; user: string },
      unknown,
    ];
    expect(input.stage).toBe("engineer");
    expect(input.user).toContain(validFiles["app.js"]);
    expect(schema).toBe(EngineerOutputSchema);
  });

  it("修复调用时包含 Reviewer issues", async () => {
    const fakeChat = vi.fn().mockResolvedValue(validEngineer);
    const issues = [
      {
        severity: "blocker" as const,
        file: "app.js" as const,
        message: "没有实现保存功能",
      },
    ];

    await runEngineer(
      makeContext({ baseFiles: validFiles }),
      validLead,
      validPlan,
      issues,
      fakeChat
    );

    const [input] = fakeChat.mock.calls[0] as [{ user: string }, unknown];
    expect(input.user).toContain("Reviewer 要求修复的问题");
    expect(input.user).toContain("没有实现保存功能");
  });

  it("将 changeSummary 的流式增量透传给回调", async () => {
    const onDelta = vi.fn();
    const fakeChat = vi.fn().mockImplementation(async (input) => {
      input.onDelta?.("创建记账系统");
      return validEngineer;
    });

    await runEngineer(
      makeContext(),
      validLead,
      validPlan,
      [],
      fakeChat,
      onDelta
    );

    const [input] = fakeChat.mock.calls[0] as [
      { streamField?: string },
      unknown,
    ];
    expect(input.streamField).toBe("changeSummary");
    expect(onDelta).toHaveBeenCalledWith("创建记账系统");
  });
});
