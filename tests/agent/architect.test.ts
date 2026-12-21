import { describe, expect, it, vi } from "vitest";
import { runArchitect } from "@/server/agent/architect";
import { ArchitectOutputSchema } from "@/server/agent/schemas";
import { makeContext, validFiles, validLead, validPlan } from "./fixtures";

describe("runArchitect", () => {
  it("输出三个文件的计划", async () => {
    const fakeChat = vi.fn().mockResolvedValue(validPlan);

    const result = await runArchitect(makeContext(), validLead, fakeChat);

    expect(result.filePlan).toHaveLength(3);

    const [input, schema] = fakeChat.mock.calls[0] as [
      { stage: string; user: string },
      unknown,
    ];
    expect(input.stage).toBe("architect");
    expect(input.user).toContain(validLead.brief);
    expect(input.user).toContain("index.html");
    expect(schema).toBe(ArchitectOutputSchema);
  });

  it("不向 Architect 发送完整文件内容", async () => {
    const fakeChat = vi.fn().mockResolvedValue(validPlan);

    await runArchitect(
      makeContext({ baseFiles: validFiles }),
      validLead,
      fakeChat
    );

    const [input] = fakeChat.mock.calls[0] as [{ user: string }, unknown];
    expect(input.user).not.toContain(validFiles["app.js"]);
    expect(input.user).toContain("index.html, styles.css, app.js");
  });
});
