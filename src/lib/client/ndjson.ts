import { RunStreamEventSchema } from "@/lib/contracts/events";
import type { RunStreamEvent } from "@/lib/contracts/events";

function dispatchLine(line: string, onEvent: (event: RunStreamEvent) => void): void {
  const trimmed = line.trim();

  if (!trimmed) {
    return;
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
  }
}

export async function readNdjsonStream(
  response: Response,
  onEvent: (event: RunStreamEvent) => void
): Promise<void> {
  if (!response.body) {
    throw new Error("响应没有可读流");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      dispatchLine(line, onEvent);
    }
  }

  buffer += decoder.decode();

  if (buffer.trim()) {
    dispatchLine(buffer, onEvent);
  }
}
