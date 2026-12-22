import { RunStreamEventSchema } from "@/lib/contracts/events";
import type { RunStreamEvent } from "@/lib/contracts/events";

export interface ReadNdjsonStreamOptions {
  requireTerminalRun?: boolean;
}

function dispatchLine(
  line: string,
  onEvent: (event: RunStreamEvent) => void
): boolean {
  const trimmed = line.trim();

  if (!trimmed) {
    return false;
  }

  let json: unknown;

  try {
    json = JSON.parse(trimmed);
  } catch {
    throw new Error("运行流包含非法 JSON");
  }

  const parsed = RunStreamEventSchema.safeParse(json);

  // 客户端必须忽略未知事件类型，向前兼容。
  if (parsed.success) {
    onEvent(parsed.data);
    return parsed.data.type === "run" && parsed.data.status !== "running";
  }

  return false;
}

export async function readNdjsonStream(
  response: Response,
  onEvent: (event: RunStreamEvent) => void,
  options: ReadNdjsonStreamOptions = {}
): Promise<void> {
  if (!response.body) {
    throw new Error("响应没有可读流");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let sawTerminalRun = false;

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      sawTerminalRun = dispatchLine(line, onEvent) || sawTerminalRun;
    }
  }

  buffer += decoder.decode();

  if (buffer.trim()) {
    sawTerminalRun = dispatchLine(buffer, onEvent) || sawTerminalRun;
  }

  if (options.requireTerminalRun && !sawTerminalRun) {
    throw new Error("运行流提前结束");
  }
}
