import type { ZodType } from "zod";
import { AppError } from "@/lib/contracts/errors";
import { requireLlmConfig } from "./config";
import { parseJsonText } from "./json";

export interface ChatJsonInput {
  system: string;
  user: string;
  maxTokens: number;
  stage: "lead" | "architect" | "engineer" | "reviewer";
  retryDelayMs?: number;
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

async function readContent(response: Response): Promise<string> {
  let body: unknown;

  try {
    body = await response.json();
  } catch {
    throw new AppError("INVALID_MODEL_OUTPUT", "模型没有返回合法 JSON", 502);
  }

  const content = (
    body as {
      choices?: Array<{ message?: { content?: unknown } }>;
    }
  )?.choices?.[0]?.message?.content;

  if (typeof content !== "string") {
    throw new AppError("INVALID_MODEL_OUTPUT", "模型响应缺少内容", 502);
  }

  return content;
}

export async function chatJson<T>(
  input: ChatJsonInput,
  schema: ZodType<T>
): Promise<T> {
  const { apiKey, baseUrl, model } = requireLlmConfig();
  const url = `${baseUrl}/chat/completions`;
  const retryDelay = input.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  for (let attempt = 0; attempt < 2; attempt += 1) {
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
          stream: false,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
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
      try {
        const content = await readContent(response);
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
        if (
          error instanceof AppError &&
          error.code === "INVALID_MODEL_OUTPUT" &&
          attempt === 0
        ) {
          await delay(retryDelay);
          continue;
        }

        throw error;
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
