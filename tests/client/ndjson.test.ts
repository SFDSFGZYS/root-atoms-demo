import { describe, expect, it } from "vitest";
import { readNdjsonStream } from "@/lib/client/ndjson";

const uuid = "11111111-1111-4111-8111-111111111111";

function responseOf(chunks: string[]): Response {
  const encoder = new TextEncoder();

  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }

        controller.close();
      },
    })
  );
}

describe("readNdjsonStream", () => {
  it("按行解析跨 chunk 的 NDJSON", async () => {
    const events: unknown[] = [];
    const response = responseOf([
      `{"type":"run","runId":"${uuid}","status":"running","stage":"lead"}\n{"type":"stage"`,
      `,"agent":"lead","status":"started","title":"分析需求"}\n`,
    ]);

    await readNdjsonStream(response, (event) => events.push(event));

    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ type: "run", status: "running" });
    expect(events[1]).toMatchObject({ type: "stage", agent: "lead" });
  });

  it("忽略未知事件类型", async () => {
    const events: unknown[] = [];
    const response = responseOf([
      `{"type":"future_event","title":"未来事件"}\n`,
      `{"type":"message","agent":"lead","content":"任务简报"}\n`,
    ]);

    await readNdjsonStream(response, (event) => events.push(event));

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "message" });
  });

  it("逐行解析 delta 与后续 message 事件", async () => {
    const events: unknown[] = [];
    const response = responseOf([
      `{"type":"delta","agent":"lead","stage":"lead","content":"构建"}\n`,
      `{"type":"delta","agent":"lead","stage":"lead","content":"记账系统"}\n`,
      `{"type":"message","agent":"lead","content":"构建记账系统"}\n`,
    ]);

    await readNdjsonStream(response, (event) => events.push(event));

    expect(events).toHaveLength(3);
    expect(events[0]).toMatchObject({ type: "delta", content: "构建" });
    expect(events[2]).toMatchObject({ type: "message" });
  });

  it("拒绝非法 JSON", async () => {
    const response = responseOf(["这不是 JSON\n"]);

    await expect(
      readNdjsonStream(response, () => undefined)
    ).rejects.toThrow("运行流包含非法 JSON");
  });

  it("要求终止事件但流提前结束时抛出错误", async () => {
    const response = responseOf([
      `{"type":"run","runId":"${uuid}","status":"running","stage":"lead"}\n`,
      `{"type":"stage","agent":"lead","status":"started","title":"分析需求"}\n`,
    ]);

    await expect(
      readNdjsonStream(response, () => undefined, {
        requireTerminalRun: true,
      })
    ).rejects.toThrow("运行流提前结束");
  });

  it("收到终止 run 事件后正常结束", async () => {
    const events: unknown[] = [];
    const response = responseOf([
      `{"type":"run","runId":"${uuid}","status":"running","stage":"lead"}\n`,
      `{"type":"run","runId":"${uuid}","status":"completed","stage":null}\n`,
    ]);

    await expect(
      readNdjsonStream(response, (event) => events.push(event), {
        requireTerminalRun: true,
      })
    ).resolves.toBeUndefined();
    expect(events).toHaveLength(2);
  });

  it("提前结束时抛出带稳定错误码的 RunStreamError", async () => {
    const response = responseOf([
      `{"type":"run","runId":"${uuid}","status":"running","stage":"lead"}\n`,
    ]);

    await expect(
      readNdjsonStream(response, () => undefined, {
        requireTerminalRun: true,
      })
    ).rejects.toMatchObject({ code: "ENDED_EARLY" });
  });
});

