import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/contracts/errors";
import type { Run } from "@/lib/contracts/run";
import type { Version } from "@/lib/contracts/version";
import * as runRoute from "@/app/api/projects/[projectId]/runs/route";
import { POST as restoreVersionRoute } from "@/app/api/projects/[projectId]/versions/[versionId]/restore/route";
import { ndjsonStream, toRunEventInput } from "@/server/services/stream";
import { makeContext, validFiles } from "../agent/fixtures";

const postRun = runRoute.POST;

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
  number: 2,
  title: "版本 2",
  summary: "复制自历史版本。",
  parentVersionId: null,
  files: validFiles,
  sourceRunId: run.id,
  createdAt: iso,
};

const {
  ensureVisitorIdMock,
  consumeVisitorQuotaMock,
  assertGlobalQuotaMock,
  getVisitorDailyLimitMock,
  getGlobalDailyLimitMock,
  createRunMock,
  loadAgentContextMock,
  streamRunMock,
  restoreVersionMock,
} = vi.hoisted(() => ({
  ensureVisitorIdMock: vi.fn(),
  consumeVisitorQuotaMock: vi.fn(),
  assertGlobalQuotaMock: vi.fn(),
  getVisitorDailyLimitMock: vi.fn(),
  getGlobalDailyLimitMock: vi.fn(),
  createRunMock: vi.fn(),
  loadAgentContextMock: vi.fn(),
  streamRunMock: vi.fn(),
  restoreVersionMock: vi.fn(),
}));

vi.mock("@/server/security/visitor-session", () => ({
  ensureVisitorId: ensureVisitorIdMock,
}));

vi.mock("@/server/security/rate-limit", () => ({
  consumeVisitorQuota: consumeVisitorQuotaMock,
  assertGlobalQuota: assertGlobalQuotaMock,
  getVisitorDailyLimit: getVisitorDailyLimitMock,
  getGlobalDailyLimit: getGlobalDailyLimitMock,
}));

vi.mock("@/server/services/run-service", () => ({
  createRun: createRunMock,
  loadAgentContext: loadAgentContextMock,
  streamRun: streamRunMock,
  restoreVersion: restoreVersionMock,
}));

function streamOf(events: unknown[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      }

      controller.close();
    },
  });
}

function runRequest(): Request {
  return new Request(`http://localhost/api/projects/${projectUuid}/runs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      prompt: "做一个可以新增、筛选和统计的记账系统。",
      baseVersionId: null,
    }),
  });
}

describe("运行 Route Handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ensureVisitorIdMock.mockResolvedValue("visitor-a");
    loadAgentContextMock.mockResolvedValue(makeContext());
    assertGlobalQuotaMock.mockResolvedValue(undefined);
    consumeVisitorQuotaMock.mockResolvedValue(19);
    getVisitorDailyLimitMock.mockReturnValue(20);
    getGlobalDailyLimitMock.mockReturnValue(200);
    createRunMock.mockResolvedValue(run);
    streamRunMock.mockReturnValue(
      streamOf([
        {
          type: "run",
          runId: run.id,
          status: "running",
          stage: "lead",
        },
        { type: "version", version },
        {
          type: "run",
          runId: run.id,
          status: "completed",
          stage: null,
        },
      ])
    );
  });

  it("成功时返回 NDJSON 流", async () => {
    const response = await postRun(runRequest(), {
      params: Promise.resolve({ projectId: projectUuid }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain(
      "application/x-ndjson"
    );
    const text = await response.text();
    expect(text).toContain('"type":"run"');
    expect(text).toContain('"type":"version"');
    expect(text).toContain('"status":"completed"');

    expect(loadAgentContextMock).toHaveBeenCalledWith({
      visitorId: "visitor-a",
      projectId: projectUuid,
      prompt: "做一个可以新增、筛选和统计的记账系统。",
      baseVersionId: null,
    });
    expect(assertGlobalQuotaMock).toHaveBeenCalledWith(200);
    expect(consumeVisitorQuotaMock).toHaveBeenCalledWith("visitor-a", 20);
    expect(createRunMock).toHaveBeenCalledWith({
      projectId: projectUuid,
      prompt: "做一个可以新增、筛选和统计的记账系统。",
      baseVersionId: null,
    });
    expect(streamRunMock).toHaveBeenCalledWith(
      run,
      makeContext(),
      expect.any(AbortSignal)
    );
  });

  it("导出 120 秒执行上限供部署平台读取", () => {
    expect(runRoute.maxDuration).toBe(120);
  });

  it("项目无权限时返回 404 且不扣额度", async () => {
    loadAgentContextMock.mockRejectedValue(
      new AppError("NOT_FOUND", "项目不存在", 404)
    );

    const response = await postRun(runRequest(), {
      params: Promise.resolve({ projectId: projectUuid }),
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "NOT_FOUND", message: "项目不存在" },
    });
    expect(assertGlobalQuotaMock).not.toHaveBeenCalled();
    expect(consumeVisitorQuotaMock).not.toHaveBeenCalled();
    expect(createRunMock).not.toHaveBeenCalled();
  });

  it("额度用尽时返回 429 且不创建运行", async () => {
    consumeVisitorQuotaMock.mockRejectedValue(
      new AppError("RATE_LIMITED", "今日生成次数已达上限", 429)
    );

    const response = await postRun(runRequest(), {
      params: Promise.resolve({ projectId: projectUuid }),
    });

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: { code: "RATE_LIMITED", message: "今日生成次数已达上限" },
    });
    expect(loadAgentContextMock).toHaveBeenCalledTimes(1);
    expect(createRunMock).not.toHaveBeenCalled();
  });

  it("失败流包含 error 和 run failed", async () => {
    streamRunMock.mockReturnValue(
      streamOf([
        {
          type: "error",
          code: "MODEL_TIMEOUT",
          stage: "lead",
          message: "模型响应超时，请重试",
        },
        {
          type: "run",
          runId: run.id,
          status: "failed",
          stage: "lead",
        },
      ])
    );

    const response = await postRun(runRequest(), {
      params: Promise.resolve({ projectId: projectUuid }),
    });

    const text = await response.text();
    expect(text).toContain('"type":"error"');
    expect(text).toContain('"status":"failed"');
  });

  it("ndjsonStream 按行输出事件", async () => {
    const stream = ndjsonStream(async (send) => {
      send({ type: "run", runId: run.id, status: "running", stage: "lead" });
      send({
        type: "stage",
        agent: "lead",
        status: "started",
        title: "分析需求",
      });
    });

    const text = await new Response(stream).text();
    const lines = text.trim().split("\n");

    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0]).type).toBe("run");
    expect(JSON.parse(lines[1]).type).toBe("stage");
  });

  it("delta 是瞬时事件，不写入 run_events", () => {
    expect(
      toRunEventInput(run.id, {
        type: "delta",
        agent: "lead",
        stage: "lead",
        content: "构建一个记账系统",
      })
    ).toBeNull();
  });
});

describe("版本回退 Route Handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ensureVisitorIdMock.mockResolvedValue("visitor-a");
    restoreVersionMock.mockResolvedValue(version);
  });

  it("回退时创建新版本", async () => {
    const response = await restoreVersionRoute(
      new Request(
        `http://localhost/api/projects/${projectUuid}/versions/${versionUuid}/restore`,
        { method: "POST" }
      ),
      {
        params: Promise.resolve({
          projectId: projectUuid,
          versionId: versionUuid,
        }),
      }
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ version });
    expect(restoreVersionMock).toHaveBeenCalledWith({
      visitorId: "visitor-a",
      projectId: projectUuid,
      versionId: versionUuid,
    });
  });

  it("版本不存在时返回 404", async () => {
    restoreVersionMock.mockRejectedValue(
      new AppError("NOT_FOUND", "版本不存在", 404)
    );

    const response = await restoreVersionRoute(
      new Request(
        `http://localhost/api/projects/${projectUuid}/versions/${versionUuid}/restore`,
        { method: "POST" }
      ),
      {
        params: Promise.resolve({
          projectId: projectUuid,
          versionId: versionUuid,
        }),
      }
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "NOT_FOUND", message: "版本不存在" },
    });
  });
});
