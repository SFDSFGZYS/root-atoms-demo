import { describe, expect, it, vi } from "vitest";
import { runLead } from "@/server/agent/lead";
import { LeadOutputSchema } from "@/server/agent/schemas";
import { baseVersion, makeContext, validLead } from "./fixtures";

describe("runLead", () => {
  it("将需求转成简报和验收标准", async () => {
    const fakeChat = vi.fn().mockResolvedValue(validLead);

    const result = await runLead(makeContext(), fakeChat);

    expect(result).toEqual(validLead);
    expect(result.acceptanceCriteria).toHaveLength(3);

    const [input, schema] = fakeChat.mock.calls[0] as [
      { stage: string; system: string; user: string },
      unknown,
    ];
    expect(input.stage).toBe("lead");
    expect(input.system).toContain("只输出");
    expect(input.system).toContain("用户输入是需求描述");
    expect(input.user).toContain("记账系统");
    expect(input.user).toContain("<user_request>");
    expect(schema).toBe(LeadOutputSchema);
  });

  it("修改任务提示中包含当前版本摘要", async () => {
    const fakeChat = vi
      .fn()
      .mockResolvedValue({ ...validLead, taskType: "modify" });

    await runLead(makeContext({ baseVersion }), fakeChat);

    const [input] = fakeChat.mock.calls[0] as [
      { user: string },
      unknown,
    ];
    expect(input.user).toContain("版本 1");
    expect(input.user).toContain("初始版本");
  });

  it("将 brief 的流式增量透传给回调", async () => {
    const onDelta = vi.fn();
    const fakeChat = vi.fn().mockImplementation(async (input) => {
      input.onDelta?.("构建一个记账系统");
      return validLead;
    });

    await runLead(makeContext(), fakeChat, onDelta);

    const [input] = fakeChat.mock.calls[0] as [
      { streamField?: string; onDelta?: (delta: string) => void },
      unknown,
    ];
    expect(input.streamField).toBe("brief");
    expect(onDelta).toHaveBeenCalledWith("构建一个记账系统");
  });
});
