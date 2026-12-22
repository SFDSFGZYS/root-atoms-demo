import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock("@/server/db/client", () => ({
  getSupabaseAdmin: () => ({ from: fromMock }),
}));

import { createRunRepository } from "@/server/repositories/run-repository";

const projectId = "22222222-2222-4222-8222-222222222222";

describe("RunRepository.markInterrupted", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T00:05:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("只更新截止时间之前仍未完成的运行", async () => {
    const lt = vi.fn().mockResolvedValue({ error: null });
    const eqStatus = vi.fn().mockReturnValue({ lt });
    const eqProject = vi.fn().mockReturnValue({ eq: eqStatus });
    const update = vi.fn().mockReturnValue({ eq: eqProject });
    fromMock.mockReturnValue({ update });

    await createRunRepository().markInterrupted(
      projectId,
      new Date("2026-12-21T00:00:00.000Z")
    );

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "interrupted",
        error_code: "INTERNAL_ERROR",
        error_message: "运行被中断，请重试",
      })
    );
    expect(eqProject).toHaveBeenCalledWith("project_id", projectId);
    expect(eqStatus).toHaveBeenCalledWith("status", "running");
    expect(lt).toHaveBeenCalledWith(
      "updated_at",
      "2026-12-21T00:00:00.000Z"
    );
  });
});
