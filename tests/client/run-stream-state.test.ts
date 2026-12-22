import { describe, expect, it } from "vitest";
import {
  applyRunStreamEvent,
  createRunStreamState,
} from "@/lib/client/run-stream";

const runId = "11111111-1111-4111-8111-111111111111";

describe("run stream state", () => {
  it("按 Agent 累积 delta 且不写入持久事件列表", () => {
    let state = createRunStreamState();

    state = applyRunStreamEvent(state, {
      type: "delta",
      agent: "lead",
      stage: "lead",
      content: "构建一个",
    });
    state = applyRunStreamEvent(state, {
      type: "delta",
      agent: "lead",
      stage: "lead",
      content: "记账系统。",
    });

    expect(state.streaming.lead).toBe("构建一个记账系统。");
    expect(state.events).toEqual([]);
  });

  it("stage started 清空该 Agent 的临时文本并保留事件", () => {
    let state = createRunStreamState();

    state = applyRunStreamEvent(state, {
      type: "delta",
      agent: "engineer",
      stage: "engineer",
      content: "旧内容",
    });
    state = applyRunStreamEvent(state, {
      type: "stage",
      agent: "engineer",
      status: "started",
      title: "修复代码",
    });

    expect(state.streaming.engineer).toBeUndefined();
    expect(state.events).toHaveLength(1);
  });

  it("最终 message 清空临时文本并保留最终消息", () => {
    let state = createRunStreamState();

    state = applyRunStreamEvent(state, {
      type: "delta",
      agent: "architect",
      stage: "architect",
      content: "实时内容",
    });
    state = applyRunStreamEvent(state, {
      type: "message",
      agent: "architect",
      content: "最终方案",
    });

    expect(state.streaming.architect).toBeUndefined();
    expect(state.events).toEqual([
      { type: "message", agent: "architect", content: "最终方案" },
    ]);
  });

  it("delta reset 清空对应 Agent 的临时文本", () => {
    let state = createRunStreamState();

    state = applyRunStreamEvent(state, {
      type: "delta",
      agent: "engineer",
      stage: "engineer",
      content: "第一次输出的临时摘要",
    });
    state = applyRunStreamEvent(state, {
      type: "delta",
      agent: "engineer",
      stage: "engineer",
      content: "",
      reset: true,
    });
    state = applyRunStreamEvent(state, {
      type: "delta",
      agent: "engineer",
      stage: "engineer",
      content: "重试后的摘要",
    });

    expect(state.streaming.engineer).toBe("重试后的摘要");
  });

  it("run 结束或失败时清空所有临时文本", () => {
    let state = createRunStreamState();

    state = applyRunStreamEvent(state, {
      type: "delta",
      agent: "lead",
      stage: "lead",
      content: "临时",
    });
    state = applyRunStreamEvent(state, {
      type: "run",
      runId,
      status: "failed",
      stage: "lead",
    });

    expect(state.streaming).toEqual({});
    expect(state.events).toHaveLength(1);
  });
});
