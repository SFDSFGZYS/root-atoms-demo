import type { ZodType } from "zod";
import { AppError } from "@/lib/contracts/errors";
import { requireLlmConfig } from "./config";
import { createJsonFieldStream, parseJsonText } from "./json";

export interface ChatJsonInput {
  system: string;
  user: string;
  maxTokens: number;
  stage: "lead" | "architect" | "engineer" | "reviewer";
  retryDelayMs?: number;
  signal?: AbortSignal;
  streamField?: string;
  onDelta?: (delta: string) => void;
  onReset?: () => void;
}

interface StreamContentResult {
  content: string;
  finishReason: string | null;
}

const REQUEST_TIMEOUT_MS = 90_000;
const DEFAULT_RETRY_DELAY_MS = 1_000;

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

function shouldRetryStatus(status: number): boolean {
  return status === 408 || status === 409 || status === 429 || status >= 500;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function readStreamContent(
  response: Response,
  onRawDelta: (delta: string) => void
): Promise<StreamContentResult> {
  const reader = response.body?.getReader();

  if (!reader) {
    throw new AppError("INVALID_MODEL_OUTPUT", "模型响应没有内容", 502);
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let finishReason: string | null = null;
  let sawDone = false;
  let dataLines: string[] = [];

  const dispatch = () => {
    if (dataLines.length === 0) {
      return;
    }

    const payload = dataLines.join("\n").trim();
    dataLines = [];

    if (!payload) {
      return;
    }

    if (payload === "[DONE]") {
      sawDone = true;
      return;
    }

    let chunk: {
      choices?: Array<{
        delta?: { content?: unknown };
        finish_reason?: unknown;
      }>;
    };

    try {
      chunk = JSON.parse(payload) as typeof chunk;
    } catch {
      throw new AppError(
        "INVALID_MODEL_OUTPUT",
        "模型流返回了非法事件",
        502
      );
    }

    const choice = chunk.choices?.[0];

    if (typeof choice?.finish_reason === "string") {
      finishReason = choice.finish_reason;
    }

    const delta = choice?.delta?.content;

    if (typeof delta === "string" && delta.length > 0) {
      content += delta;
      onRawDelta(delta);
    }
  };

  try {
    while (!sawDone) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      let newlineIndex = buffer.indexOf("\n");

      while (newlineIndex !== -1) {
        let line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);

        if (line.endsWith("\r")) {
          line = line.slice(0, -1);
        }

        if (line === "") {
          dispatch();

          if (sawDone) {
            break;
          }
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        }

        newlineIndex = buffer.indexOf("\n");
      }
    }

    if (!sawDone) {
      buffer += decoder.decode();

      if (buffer.trim().startsWith("data:")) {
        dataLines.push(buffer.trim().slice(5).trimStart());
      }

      dispatch();
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }

  if (finishReason === "length") {
    throw new AppError("INVALID_MODEL_OUTPUT", "模型输出被截断", 502);
  }

  if (content.trim().length === 0) {
    throw new AppError("INVALID_MODEL_OUTPUT", "模型响应缺少内容", 502);
  }

  return { content, finishReason };
}

export async function chatJson<T>(
  input: ChatJsonInput,
  schema: ZodType<T>
): Promise<T> {
  const { apiKey, baseUrl, model } = requireLlmConfig();
  const url = `${baseUrl}/chat/completions`;
  const retryDelay = input.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const timeoutSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const signal = input.signal
      ? AbortSignal.any([timeoutSignal, input.signal])
      : timeoutSignal;
    let response: Response;

    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: input.system },
            { role: "user", content: input.user },
          ],
          response_format: { type: "json_object" },
          thinking: { type: "disabled" },
          max_tokens: input.maxTokens,
          stream: true,
        }),
        signal,
      });
    } catch (error) {
      if (input.signal?.aborted) {
        throw new AppError("INTERNAL_ERROR", "运行已停止", 499);
      }

      if (isTimeoutError(error)) {
        throw new AppError("MODEL_TIMEOUT", "模型响应超时，请重试", 502);
      }

      if (attempt === 0) {
        await delay(retryDelay);
        continue;
      }

      throw new AppError("MODEL_UNAVAILABLE", "模型服务暂时不可用", 502);
    }

    if (response.ok) {
      const fieldStream = input.streamField
        ? createJsonFieldStream(input.streamField)
        : null;
      let emittedVisible = false;

      try {
        const { content } = await readStreamContent(response, (rawDelta) => {
          if (!fieldStream || !input.onDelta) {
            return;
          }

          const visibleDelta = fieldStream.push(rawDelta);

          if (visibleDelta) {
            emittedVisible = true;
            input.onDelta(visibleDelta);
          }
        });
        const parsed = parseJsonText(content);
        const result = schema.safeParse(parsed);

        if (!result.success) {
          throw new AppError(
            "INVALID_MODEL_OUTPUT",
            "模型输出不符合预期结构",
            502
          );
        }

        return result.data;
      } catch (error) {
        if (input.signal?.aborted) {
          throw new AppError("INTERNAL_ERROR", "运行已停止", 499);
        }

        if (isTimeoutError(error)) {
          throw new AppError("MODEL_TIMEOUT", "模型响应超时，请重试", 502);
        }

        if (error instanceof AppError) {
          if (error.code === "INVALID_MODEL_OUTPUT" && attempt === 0) {
            if (emittedVisible) {
              input.onReset?.();
            }

            await delay(retryDelay);
            continue;
          }

          throw error;
        }

        if (attempt === 0) {
          if (emittedVisible) {
            input.onReset?.();
          }

          await delay(retryDelay);
          continue;
        }

        throw new AppError("MODEL_UNAVAILABLE", "模型服务暂时不可用", 502);
      }
    }

    if (attempt === 0 && shouldRetryStatus(response.status)) {
      await delay(retryDelay);
      continue;
    }

    throw new AppError(
      "MODEL_UNAVAILABLE",
      `模型请求失败（HTTP ${response.status}）`,
      502
    );
  }

  throw new AppError("MODEL_UNAVAILABLE", "模型服务暂时不可用", 502);
}
