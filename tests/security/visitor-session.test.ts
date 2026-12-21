import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const { cookiesMock, upsertVisitorMock } = vi.hoisted(() => ({
  cookiesMock: vi.fn(),
  upsertVisitorMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));

vi.mock("@/server/repositories/visitor-repository", () => ({
  upsertVisitor: upsertVisitorMock,
}));

import {
  VISITOR_COOKIE_NAME,
  ensureVisitorId,
  hashVisitorToken,
} from "@/server/security/visitor-session";

const secret = "test-visitor-hash-secret";

describe("hashVisitorToken", () => {
  it("相同输入产生相同 hash", () => {
    expect(hashVisitorToken("abc", secret)).toBe(
      hashVisitorToken("abc", secret)
    );
  });

  it("不同密钥产生不同 hash", () => {
    expect(hashVisitorToken("abc", "secret-a")).not.toBe(
      hashVisitorToken("abc", "secret-b")
    );
  });

  it("返回 HMAC-SHA256 十六进制摘要而不是原始令牌", () => {
    const hash = hashVisitorToken("abc", secret);

    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toBe("abc");
  });

  it("不同令牌产生不同 hash", () => {
    expect(hashVisitorToken("abc", secret)).not.toBe(
      hashVisitorToken("abd", secret)
    );
  });
});

describe("ensureVisitorId", () => {
  const originalSecret = process.env.VISITOR_HASH_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.VISITOR_HASH_SECRET = secret;
    upsertVisitorMock.mockResolvedValue("visitor-id");
  });

  afterAll(() => {
    if (originalSecret === undefined) {
      delete process.env.VISITOR_HASH_SECRET;
    } else {
      process.env.VISITOR_HASH_SECRET = originalSecret;
    }
  });

  it("已有 Cookie 时复用令牌且不写入新 Cookie", async () => {
    const get = vi.fn().mockReturnValue({ value: "existing-token" });
    const set = vi.fn();
    cookiesMock.mockResolvedValue({ get, set });

    await expect(ensureVisitorId()).resolves.toBe("visitor-id");

    expect(set).not.toHaveBeenCalled();
    expect(upsertVisitorMock).toHaveBeenCalledWith(
      hashVisitorToken("existing-token", secret)
    );
  });

  it("没有 Cookie 时签发 HttpOnly SameSite=Lax Cookie", async () => {
    const get = vi.fn().mockReturnValue(undefined);
    const set = vi.fn();
    cookiesMock.mockResolvedValue({ get, set });

    await expect(ensureVisitorId()).resolves.toBe("visitor-id");

    expect(set).toHaveBeenCalledTimes(1);
    const [name, token, options] = set.mock.calls[0] as [
      string,
      string,
      Record<string, unknown>,
    ];

    expect(name).toBe(VISITOR_COOKIE_NAME);
    expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    expect(upsertVisitorMock).toHaveBeenCalledWith(
      hashVisitorToken(token, secret)
    );
  });

  it("缺少 VISITOR_HASH_SECRET 时抛出 INTERNAL_ERROR 且不写 Cookie", async () => {
    delete process.env.VISITOR_HASH_SECRET;
    const get = vi.fn().mockReturnValue(undefined);
    const set = vi.fn();
    cookiesMock.mockResolvedValue({ get, set });

    await expect(ensureVisitorId()).rejects.toMatchObject({
      code: "INTERNAL_ERROR",
    });
    expect(set).not.toHaveBeenCalled();
  });
});
