import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { chatJson, type ChatJsonInput } from "@/server/llm/deepseek";
import { requireLlmConfig } from "@/server/llm/config";

const schema = z.object({ ok: z.boolean() }).strict();
const textSchema = z
  .object({ ok: z.boolean(), text: z.string() })
  .strict();

const input: ChatJsonInput = {
  system: "只输出 JSON",
  user: "返回 ok",
  maxTokens: 100,
  stage: "lead",
  retryDelayMs: 0,
};

function sseEvent(content: string, finishReason: string | null = null): string {
  return `data: ${JSON.stringify({
    choices: [{ delta: { content }, finish_reason: finishReason }],
  })}\n\n`;
}

function sseResponse(
  content: string,
  options: { finishReason?: string | null; status?: number } = {}
): Response {
  const encoder = new TextEncoder();
  const text = `${sseEvent(content, options.finishReason ?? null)}data: [DONE]\n\n`;
  const bytes = encoder.encode(text);
  // 按单字节切分，覆盖跨 chunk 的 SSE 帧和中文字符。
  const chunks = Array.from(bytes, (byte) => new Uint8Array([byte]));

  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(chunk);
        }

        controller.close();
      },
    }),
    {
      status: options.status ?? 200,
      headers: { "content-type": "text/event-stream; charset=utf-8" },
    }
  );
}

function chunkedSseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();

  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }

        controller.close();
      },
    }),
    {
      status: 200,
      headers: { "content-type": "text/event-stream; charset=utf-8" },
    }
  );
}

describe("requireLlmConfig", () => {
  const originalKey = process.env.DEEPSEEK_API_KEY;
  const originalBaseUrl = process.env.DEEPSEEK_BASE_URL;
  const originalModel = process.env.DEEPSEEK_MODEL;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.DEEPSEEK_API_KEY;
    } else {
      process.env.DEEPSEEK_API_KEY = originalKey;
    }

    if (originalBaseUrl === undefined) {
      delete process.env.DEEPSEEK_BASE_URL;
    } else {
      process.env.DEEPSEEK_BASE_URL = originalBaseUrl;
    }

    if (originalModel === undefined) {
      delete process.env.DEEPSEEK_MODEL;
    } else {
      process.env.DEEPSEEK_MODEL = originalModel;
    }
  });

  it("缺少 API Key 时抛出 INTERNAL_ERROR", () => {
    delete process.env.DEEPSEEK_API_KEY;

    expect(() => requireLlmConfig()).toThrow("缺少 DEEPSEEK_API_KEY");
  });

  it("使用默认 Base URL 和模型名", () => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    delete process.env.DEEPSEEK_BASE_URL;
    delete process.env.DEEPSEEK_MODEL;

    expect(requireLlmConfig()).toEqual({
      apiKey: "test-key",
      baseUrl: "https://api.deepseek.com",
      model: "deepseek-flash",
    });
  });
});

describe("chatJson", () => {
  const originalKey = process.env.DEEPSEEK_API_KEY;
  const originalBaseUrl = process.env.DEEPSEEK_BASE_URL;
  const originalModel = process.env.DEEPSEEK_MODEL;

  beforeEach(() => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    process.env.DEEPSEEK_BASE_URL = "https://api.deepseek.com";
    process.env.DEEPSEEK_MODEL = "deepseek-flash";
  });

  afterEach(() => {
    vi.unstubAllGlobals();

    if (originalKey === undefined) {
      delete process.env.DEEPSEEK_API_KEY;
    } else {
      process.env.DEEPSEEK_API_KEY = originalKey;
    }

    if (originalBaseUrl === undefined) {
      delete process.env.DEEPSEEK_BASE_URL;
    } else {
      process.env.DEEPSEEK_BASE_URL = originalBaseUrl;
    }

    if (originalModel === undefined) {
      delete process.env.DEEPSEEK_MODEL;
    } else {
      process.env.DEEPSEEK_MODEL = originalModel;
    }
  });

  it("流式返回合法 JSON 并通过 schema 校验", async () => {
    const fetchMock = vi.fn().mockResolvedValue(sseResponse('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: "deepseek-flash",
      response_format: { type: "json_object" },
      thinking: { type: "disabled" },
      max_tokens: 100,
      stream: true,
    });
    expect(init.headers).toMatchObject({
      Authorization: "Bearer test-key",
    });
  });

  it("按 streamField 逐块回调可见文本", async () => {
    const onDelta = vi.fn();
    const response = chunkedSseResponse([
      sseEvent('{"ok":true,"text":"'),
      sseEvent("你好"),
      sseEvent("，世界"),
      sseEvent('"}'),
      "data: [DONE]\n\n",
    ]);
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      chatJson({ ...input, streamField: "text", onDelta }, textSchema)
    ).resolves.toEqual({ ok: true, text: "你好，世界" });

    expect(onDelta.mock.calls.map(([chunk]) => chunk).join("")).toBe(
      "你好，世界"
    );
  });

  it("第一次 500、第二次成功时重试一次", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(sseResponse('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("两次 500 后抛出 MODEL_UNAVAILABLE", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response("{}", { status: 500 }))
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "MODEL_UNAVAILABLE",
      status: 502,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("两次非法 JSON 抛出 INVALID_MODEL_OUTPUT", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(sseResponse("这不是 JSON")));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "INVALID_MODEL_OUTPUT",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("第一次非法 JSON、第二次成功时重试一次", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(sseResponse("这不是 JSON"))
      .mockResolvedValueOnce(sseResponse('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("已经输出可见文本后先 reset 再重试一次", async () => {
    const onDelta = vi.fn();
    const onReset = vi.fn();
    const brokenContent = '{"ok":true,"text":"已显示内容"';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(sseResponse(brokenContent))
      .mockResolvedValueOnce(sseResponse('{"ok":true,"text":"重试成功"}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      chatJson(
        { ...input, streamField: "text", onDelta, onReset },
        textSchema
      )
    ).resolves.toEqual({ ok: true, text: "重试成功" });
    expect(onDelta).toHaveBeenCalled();
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("schema 不匹配时抛出 INVALID_MODEL_OUTPUT", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(sseResponse('{"ok":"yes"}'))
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "INVALID_MODEL_OUTPUT",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("模型输出达到长度上限时抛出 INVALID_MODEL_OUTPUT", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        sseResponse('{"ok":true', { finishReason: "length" })
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "INVALID_MODEL_OUTPUT",
    });
  });

  it("超时抛出 MODEL_TIMEOUT 且不重试", async () => {
    const timeoutError = new Error("timeout");
    timeoutError.name = "TimeoutError";
    const fetchMock = vi.fn().mockRejectedValue(timeoutError);
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "MODEL_TIMEOUT",
      status: 502,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("网络错误重试一次后成功", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(sseResponse('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("不可重试的 400 直接抛出 MODEL_UNAVAILABLE", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response("{}", { status: 400 }))
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "MODEL_UNAVAILABLE",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("外部 AbortSignal 中止上游请求且不重试", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new DOMException("aborted", "AbortError"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      chatJson({ ...input, signal: controller.signal }, schema)
    ).rejects.toMatchObject({
      code: "INTERNAL_ERROR",
      status: 499,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
