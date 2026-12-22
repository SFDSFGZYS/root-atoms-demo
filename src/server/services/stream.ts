import type { RunStreamEvent } from "@/lib/contracts/events";
import { RunEventAgentSchema } from "@/lib/contracts/run";
import type { AppendRunEventInput } from "@/server/repositories/run-repository";

export function ndjsonStream(
  run: (send: (event: RunStreamEvent) => void) => Promise<void>
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: RunStreamEvent) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          // 客户端可能已经断开，后续事件仍会写入数据库。
        }
      };

      try {
        await run(send);
      } finally {
        try {
          controller.close();
        } catch {
          // 流可能已经关闭。
        }
      }
    },
  });
}

function resolveAgent(agent: string): AppendRunEventInput["agent"] {
  const parsed = RunEventAgentSchema.safeParse(agent);
  return parsed.success ? parsed.data : "system";
}

export function toRunEventInput(
  runId: string,
  event: RunStreamEvent
): AppendRunEventInput | null {
  switch (event.type) {
    case "run":
      return {
        runId,
        agent: "system",
        type: "activity",
        title: `运行状态：${event.status}`,
        detail: { status: event.status, stage: event.stage },
      };
    case "stage":
      return {
        runId,
        agent: resolveAgent(event.agent),
        type: event.status === "started" ? "stage_started" : "stage_completed",
        title: event.title.slice(0, 300),
        detail: {},
      };
    case "activity":
      return {
        runId,
        agent: resolveAgent(event.agent),
        type: "activity",
        title: event.title.slice(0, 300),
        detail: event.detail,
      };
    case "delta":
      // 模型文本增量是瞬时反馈，不写入 run_events。
      return null;
    case "message":
      return {
        runId,
        agent: resolveAgent(event.agent),
        type: "message",
        title: event.content.slice(0, 300),
        detail: { content: event.content },
      };
    case "version":
      return {
        runId,
        agent: "system",
        type: "activity",
        title: "版本已保存",
        detail: {
          versionId: event.version.id,
          number: event.version.number,
        },
      };
    case "error":
      return {
        runId,
        agent: "system",
        type: "error",
        title: event.message.slice(0, 300),
        detail: { code: event.code, stage: event.stage },
      };
  }
}
