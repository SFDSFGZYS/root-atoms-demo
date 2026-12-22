import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/contracts/errors";
import type { RunStreamEvent } from "@/lib/contracts/events";
import type { Run } from "@/lib/contracts/run";
import type { Version } from "@/lib/contracts/version";
import {
  runPipeline,
  type PipelineDependencies,
  type PipelineInput,
} from "@/server/agent/pipeline";
import {
  makeContext,
  rejectedReview,
  validEngineer,
  validFiles,
  validLead,
  validPlan,
} from "./fixtures";

const uuid = "11111111-1111-4111-8111-111111111111";
const projectUuid = "22222222-2222-4222-8222-222222222222";
const versionUuid = "33333333-3333-4333-8333-333333333333";
const iso = "2026-12-21T00:00:00.000Z";

const run: Run = {
  id: uuid,
  projectId: projectUuid,
  userMessage: "做一个记账系统",
  baseVersionId: null,
  status: "running",
  currentStage: "lead",
  errorCode: null,
  errorMessage: null,
  versionId: null,
  createdAt: iso,
  updatedAt: iso,
  completedAt: null,
  events: [],
};

const version: Version = {
  id: versionUuid,
  projectId: projectUuid,
  number: 1,
  title: "记账系统",
  summary: validEngineer.changeSummary,
  parentVersionId: null,
  files: validFiles,
  sourceRunId: run.id,
  createdAt: iso,
};

function makeFakeDeps(
  overrides: Partial<PipelineDependencies> = {}
): PipelineDependencies {
  const deps = {
    lead: vi.fn().mockResolvedValue(validLead),
    architect: vi.fn().mockResolvedValue(validPlan),
    engineer: vi.fn().mockResolvedValue(validEngineer),
    reviewer: vi.fn().mockResolvedValue({
      approved: true,
      summary: "实现满足验收标准，审核通过。",
      issues: [],
    }),
    validate: vi.fn().mockReturnValue({ ok: true, issues: [] }),
    versionRepo: {
      createVersion: vi.fn().mockResolvedValue(version),
      findById: vi.fn(),
      listByProject: vi.fn(),
    },
    runRepo: {
      create: vi.fn(),
      appendEvent: vi.fn(),
      updateStatus: vi.fn().mockResolvedValue(undefined),
      markInterrupted: vi.fn(),
      countToday: vi.fn(),
    },
  } as unknown as PipelineDependencies;

  return { ...deps, ...overrides };
}

function makeInput(
  send = vi.fn().mockResolvedValue(undefined),
  signal?: AbortSignal
): PipelineInput {
  return {
    run,
    ctx: makeContext(),
    send: send as unknown as (event: RunStreamEvent) => Promise<void>,
    signal,
  };
}

describe("runPipeline", () => {
  it("成功时保存版本并完成运行", async () => {
    const deps = makeFakeDeps();
    const send = vi.fn().mockResolvedValue(undefined);

    const result = await runPipeline(makeInput(send), deps);

    expect(result.status).toBe("completed");
    expect(deps.versionRepo.createVersion).toHaveBeenCalledTimes(1);
    expect(deps.runRepo.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "completed",
        versionId: version.id,
        errorCode: null,
        errorMessage: null,
      })
    );
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: "version", version })
    );
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ type: "run", status: "completed" })
    );
  });

  it("Reviewer 拒绝且修复失败时不保存版本", async () => {
    const deps = makeFakeDeps({
      reviewer: vi
        .fn()
        .mockResolvedValueOnce(rejectedReview)
        .mockResolvedValueOnce({
          ...rejectedReview,
          summary: "修复后仍未通过审核。",
          issues: [
            {
              severity: "blocker",
              file: "app.js",
              message: "仍然没有实现按分类筛选。",
            },
          ],
        }),
    });

    const result = await runPipeline(makeInput(), deps);

    expect(result.status).toBe("failed");
    expect(result.errorCode).toBe("REVIEW_REJECTED");
    expect(deps.versionRepo.createVersion).not.toHaveBeenCalled();
    expect(deps.engineer).toHaveBeenCalledTimes(2);
    expect(deps.runRepo.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", errorCode: "REVIEW_REJECTED" })
    );
  });

  it("确定性校验失败时修复一次后通过", async () => {
    const deps = makeFakeDeps({
      validate: vi
        .fn()
        .mockReturnValueOnce({
          ok: false,
          issues: [
            {
              code: "JS_SYNTAX",
              file: "app.js",
              message: "JavaScript 语法错误",
            },
          ],
        })
        .mockReturnValueOnce({ ok: true, issues: [] }),
    });

    const result = await runPipeline(makeInput(), deps);

    expect(result.status).toBe("completed");
    expect(deps.engineer).toHaveBeenCalledTimes(2);
    expect(deps.versionRepo.createVersion).toHaveBeenCalledTimes(1);
  });

  it("确定性校验两次失败时返回 VALIDATION_FAILED", async () => {
    const deps = makeFakeDeps({
      validate: vi.fn().mockReturnValue({
        ok: false,
        issues: [
          {
            code: "JS_SYNTAX",
            file: "app.js",
            message: "JavaScript 语法错误",
          },
        ],
      }),
    });

    const result = await runPipeline(makeInput(), deps);

    expect(result.status).toBe("failed");
    expect(result.errorCode).toBe("VALIDATION_FAILED");
    expect(deps.versionRepo.createVersion).not.toHaveBeenCalled();
    expect(deps.engineer).toHaveBeenCalledTimes(2);
  });

  it("Lead 失败时不保存版本并标记运行失败", async () => {
    const deps = makeFakeDeps({
      lead: vi
        .fn()
        .mockRejectedValue(
          new AppError("MODEL_TIMEOUT", "模型响应超时，请重试", 502)
        ),
    });

    const result = await runPipeline(makeInput(), deps);

    expect(result.status).toBe("failed");
    expect(result.errorCode).toBe("MODEL_TIMEOUT");
    expect(deps.versionRepo.createVersion).not.toHaveBeenCalled();
    expect(deps.runRepo.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", errorCode: "MODEL_TIMEOUT" })
    );
  });

  it("Reviewer 仅有 warning 时视为通过", async () => {
    const deps = makeFakeDeps({
      reviewer: vi.fn().mockResolvedValue({
        approved: false,
        summary: "实现基本满足要求，但存在非阻塞警告。",
        issues: [
          {
            severity: "warning",
            file: "styles.css",
            message: "建议补充更清晰的焦点样式。",
          },
        ],
      }),
    });

    const result = await runPipeline(makeInput(), deps);

    expect(result.status).toBe("completed");
    expect(deps.engineer).toHaveBeenCalledTimes(1);
    expect(deps.versionRepo.createVersion).toHaveBeenCalledTimes(1);
  });

  it("将阶段流式增量转换为 delta 事件并排在 message 之前", async () => {
    const lead = vi.fn(
      async (
        _ctx: unknown,
        onDelta?: (content: string) => void
      ) => {
        onDelta?.("构建一个");
        onDelta?.("记账系统。");
        return validLead;
      }
    );
    const deps = makeFakeDeps({ lead });
    const send = vi.fn().mockResolvedValue(undefined);

    const result = await runPipeline(makeInput(send), deps);

    expect(result.status).toBe("completed");
    const events = send.mock.calls.map(([event]) => event as RunStreamEvent);
    const deltaEvents = events.filter((event) => event.type === "delta");
    expect(deltaEvents).toEqual([
      {
        type: "delta",
        agent: "lead",
        stage: "lead",
        content: "构建一个",
      },
      {
        type: "delta",
        agent: "lead",
        stage: "lead",
        content: "记账系统。",
      },
    ]);
    const firstDelta = events.findIndex((event) => event.type === "delta");
    const leadMessage = events.findIndex(
      (event) => event.type === "message" && event.agent === "lead"
    );
    expect(firstDelta).toBeGreaterThan(-1);
    expect(firstDelta).toBeLessThan(leadMessage);
  });

  it("客户端中止时标记运行中断而不是失败", async () => {
    const controller = new AbortController();
    const deps = makeFakeDeps({
      lead: vi.fn(async () => {
        controller.abort();
        throw new DOMException("aborted", "AbortError");
      }),
    });

    const result = await runPipeline(
      makeInput(undefined, controller.signal),
      deps
    );

    expect(result.status).toBe("interrupted");
    expect(deps.versionRepo.createVersion).not.toHaveBeenCalled();
    expect(deps.runRepo.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "interrupted",
        errorCode: null,
        errorMessage: "运行已停止",
      })
    );
  });

  it("模型重试 reset 回调发送 delta reset 事件", async () => {
    const lead = vi.fn(
      async (
        _ctx: unknown,
        onDelta?: (content: string) => void,
        onReset?: () => void
      ) => {
        onDelta?.("重试前的文本");
        onReset?.();
        onDelta?.("重试后的文本");
        return validLead;
      }
    );
    const deps = makeFakeDeps({ lead });
    const send = vi.fn().mockResolvedValue(undefined);

    const result = await runPipeline(makeInput(send), deps);

    expect(result.status).toBe("completed");
    expect(send).toHaveBeenCalledWith({
      type: "delta",
      agent: "lead",
      stage: "lead",
      content: "",
      reset: true,
    });
  });
});
