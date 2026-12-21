import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/contracts/errors";

const { consumeQuotaMock, countTodayRunsMock } = vi.hoisted(() => ({
  consumeQuotaMock: vi.fn(),
  countTodayRunsMock: vi.fn(),
}));

vi.mock("@/server/repositories/usage-repository", () => ({
  consumeVisitorQuota: consumeQuotaMock,
  countTodayRuns: countTodayRunsMock,
}));

import {
  assertGlobalQuota,
  consumeVisitorQuota,
} from "@/server/security/rate-limit";

describe("consumeVisitorQuota", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("第一次调用返回剩余额度", async () => {
    consumeQuotaMock.mockResolvedValue(19);

    await expect(consumeVisitorQuota("visitor-a", 20)).resolves.toBe(19);
    expect(consumeQuotaMock).toHaveBeenCalledWith("visitor-a", 20);
  });

  it("额度恰好用完时仍允许本次调用", async () => {
    consumeQuotaMock.mockResolvedValue(0);

    await expect(consumeVisitorQuota("visitor-a", 20)).resolves.toBe(0);
  });

  it("额度超限时抛出 RATE_LIMITED", async () => {
    consumeQuotaMock.mockResolvedValue(-1);

    await expect(consumeVisitorQuota("visitor-a", 20)).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
  });

  it("仓储错误原样抛出", async () => {
    const error = new AppError("INTERNAL_ERROR", "数据库错误", 500);
    consumeQuotaMock.mockRejectedValue(error);

    await expect(consumeVisitorQuota("visitor-a", 20)).rejects.toBe(error);
  });
});

describe("assertGlobalQuota", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("全站额度未用完时通过", async () => {
    countTodayRunsMock.mockResolvedValue(199);

    await expect(assertGlobalQuota(200)).resolves.toBeUndefined();
    expect(countTodayRunsMock).toHaveBeenCalledTimes(1);
  });

  it("全站额度用尽时抛出 RATE_LIMITED 且不调用模型", async () => {
    countTodayRunsMock.mockResolvedValue(200);
    const model = vi.fn();

    await expect(
      (async () => {
        await assertGlobalQuota(200);
        await model();
      })()
    ).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 });
    expect(model).not.toHaveBeenCalled();
  });
});
