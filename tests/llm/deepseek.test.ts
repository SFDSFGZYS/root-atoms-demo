import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { chatJson, type ChatJsonInput } from "@/server/llm/deepseek";
import { requireLlmConfig } from "@/server/llm/config";

const schema = z.object({ ok: z.boolean() }).strict();

const input: ChatJsonInput = {
  system: "只输出 JSON",
  user: "返回 ok",
  maxTokens: 100,
  stage: "lead",
  retryDelayMs: 0,
};

function completionResponse(content: string, status = 200): Response {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content } }],
    }),
    {
      status,
      headers: { "content-type": "application/json" },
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

  it("合法 JSON 返回并通过 schema 校验", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(completionResponse('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect(JSON.parse(String(init.body))).toMatchObject({
      model: "deepseek-flash",
      response_format: { type: "json_object" },
      thinking: { type: "disabled" },
      max_tokens: 100,
    });
    expect(init.headers).toMatchObject({
      Authorization: "Bearer test-key",
    });
  });

  it("第一次 500、第二次成功时重试一次", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(completionResponse('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("两次 500 后抛出 MODEL_UNAVAILABLE", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(new Response("{}", { status: 500 })));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "MODEL_UNAVAILABLE",
      status: 502,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("非法 JSON 抛出 INVALID_MODEL_OUTPUT", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(completionResponse("这不是 JSON"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "INVALID_MODEL_OUTPUT",
    });
  });

  it("第一次非法 JSON、第二次成功时重试一次", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(completionResponse("这不是 JSON"))
      .mockResolvedValueOnce(completionResponse('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("schema 不匹配抛出 INVALID_MODEL_OUTPUT", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(completionResponse('{"ok":"yes"}'));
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
      .mockResolvedValueOnce(completionResponse('{"ok":true}'));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("不可重试的 400 直接抛出 MODEL_UNAVAILABLE", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(new Response("{}", { status: 400 })));
    vi.stubGlobal("fetch", fetchMock);

    await expect(chatJson(input, schema)).rejects.toMatchObject({
      code: "MODEL_UNAVAILABLE",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

