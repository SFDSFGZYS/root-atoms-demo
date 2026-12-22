import { describe, expect, it } from "vitest";
import {
  AppError,
  ErrorCodes,
  ErrorCodeSchema,
} from "@/lib/contracts/errors";
import {
  CreateProjectRequestSchema,
  CreateRunRequestSchema,
} from "@/lib/contracts/api";
import { ProjectSchema } from "@/lib/contracts/project";
import {
  GeneratedFilesSchema,
  VersionSchema,
} from "@/lib/contracts/version";
import {
  RunEventSchema,
  RunSchema,
  RunStageSchema,
  RunStatusSchema,
} from "@/lib/contracts/run";
import { RunStreamEventSchema } from "@/lib/contracts/events";

const uuid = "11111111-1111-4111-8111-111111111111";
const otherUuid = "22222222-2222-4222-8222-222222222222";
const iso = "2026-12-21T00:00:00.000Z";

const validFiles = {
  "index.html": "<!doctype html><html><body></body></html>",
  "styles.css": "body { margin: 0; }",
  "app.js": "console.log('ok');",
};

const validVersion = {
  id: uuid,
  projectId: otherUuid,
  number: 1,
  title: "记账系统",
  summary: "支持新增记录、分类筛选和月度汇总。",
  parentVersionId: null,
  files: validFiles,
  sourceRunId: null,
  createdAt: iso,
};

const validRunEvent = {
  id: 1,
  runId: uuid,
  sequence: 0,
  agent: "lead",
  type: "stage_started",
  title: "分析需求",
  detail: {},
  createdAt: iso,
};

const validRun = {
  id: uuid,
  projectId: otherUuid,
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
  events: [validRunEvent],
};

describe("错误模型", () => {
  it("包含全部稳定错误码", () => {
    expect(ErrorCodes).toEqual([
      "INVALID_REQUEST",
      "NOT_FOUND",
      "RATE_LIMITED",
      "MODEL_TIMEOUT",
      "MODEL_UNAVAILABLE",
      "INVALID_MODEL_OUTPUT",
      "VALIDATION_FAILED",
      "REVIEW_REJECTED",
      "PREVIEW_ASSEMBLY_FAILED",
      "INTERNAL_ERROR",
    ]);
    expect(new Set(ErrorCodes).size).toBe(ErrorCodes.length);
  });

  it("ErrorCodeSchema 接受已知错误码并拒绝未知值", () => {
    expect(ErrorCodeSchema.parse("RATE_LIMITED")).toBe("RATE_LIMITED");
    expect(() => ErrorCodeSchema.parse("UNKNOWN")).toThrow();
  });

  it("AppError 携带 code、message 和 status", () => {
    const error = new AppError("NOT_FOUND", "项目不存在", 404);

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("AppError");
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe("项目不存在");
    expect(error.status).toBe(404);
  });
});

describe("CreateProjectRequestSchema", () => {
  it("接受合法请求并补齐默认名称", () => {
    expect(
      CreateProjectRequestSchema.parse({ prompt: "做一个记账系统" })
    ).toEqual({
      prompt: "做一个记账系统",
      name: null,
    });
  });

  it("拒绝未知字段", () => {
    expect(() =>
      CreateProjectRequestSchema.parse({
        prompt: "做一个记账系统",
        admin: true,
      })
    ).toThrow();
  });

  it("拒绝空提示词和纯空白提示词", () => {
    expect(() => CreateProjectRequestSchema.parse({ prompt: "" })).toThrow();
    expect(() =>
      CreateProjectRequestSchema.parse({ prompt: "   " })
    ).toThrow();
  });

  it("拒绝超长提示词和超长名称", () => {
    expect(() =>
      CreateProjectRequestSchema.parse({ prompt: "a".repeat(4001) })
    ).toThrow();
    expect(() =>
      CreateProjectRequestSchema.parse({
        prompt: "做一个记账系统",
        name: "a".repeat(81),
      })
    ).toThrow();
  });
});

describe("CreateRunRequestSchema", () => {
  it("接受合法请求并补齐默认基准版本", () => {
    expect(
      CreateRunRequestSchema.parse({ prompt: "把主题改成绿色" })
    ).toEqual({
      prompt: "把主题改成绿色",
      baseVersionId: null,
    });
  });

  it("接受合法的 baseVersionId", () => {
    expect(
      CreateRunRequestSchema.parse({
        prompt: "把主题改成绿色",
        baseVersionId: uuid,
      })
    ).toEqual({
      prompt: "把主题改成绿色",
      baseVersionId: uuid,
    });
  });

  it("拒绝非法 UUID 和未知字段", () => {
    expect(() =>
      CreateRunRequestSchema.parse({
        prompt: "把主题改成绿色",
        baseVersionId: "not-a-uuid",
      })
    ).toThrow();
    expect(() =>
      CreateRunRequestSchema.parse({
        prompt: "把主题改成绿色",
        force: true,
      })
    ).toThrow();
  });
});

describe("GeneratedFilesSchema", () => {
  it("接受固定的三个文件", () => {
    expect(GeneratedFilesSchema.parse(validFiles)).toEqual(validFiles);
  });

  it("拒绝缺失文件、额外文件和空 index.html", () => {

    expect(() =>
      GeneratedFilesSchema.parse({
        "index.html": validFiles["index.html"],
        "styles.css": validFiles["styles.css"],
      })
    ).toThrow();
    expect(() =>
      GeneratedFilesSchema.parse({ ...validFiles, "extra.txt": "x" })
    ).toThrow();
    expect(() =>
      GeneratedFilesSchema.parse({ ...validFiles, "index.html": "" })
    ).toThrow();
  });
});

describe("ProjectSchema", () => {
  it("接受合法项目", () => {
    const project = {
      id: uuid,
      name: "记账系统",
      createdAt: iso,
      updatedAt: iso,
    };

    expect(ProjectSchema.parse(project)).toEqual(project);
  });

  it("拒绝未知字段", () => {
    expect(() =>
      ProjectSchema.parse({
        id: uuid,
        name: "记账系统",
        createdAt: iso,
        updatedAt: iso,
        visitorId: otherUuid,
      })
    ).toThrow();
  });
});

describe("VersionSchema", () => {
  it("接受合法版本", () => {
    expect(VersionSchema.parse(validVersion)).toEqual(validVersion);
  });

  it("拒绝未知字段和非法文件结构", () => {
    expect(() =>
      VersionSchema.parse({ ...validVersion, extra: true })
    ).toThrow();
    expect(() =>
      VersionSchema.parse({
        ...validVersion,
        files: { "index.html": "ok" },
      })
    ).toThrow();
  });
});

describe("RunStatusSchema 和 RunStageSchema", () => {
  it("接受全部运行状态", () => {
    for (const status of ["running", "completed", "failed", "interrupted"]) {
      expect(RunStatusSchema.parse(status)).toBe(status);
    }
    expect(() => RunStatusSchema.parse("paused")).toThrow();
  });

  it("接受全部运行阶段", () => {
    for (const stage of [
      "lead",
      "architect",
      "engineer",
      "reviewer",
      "validate",
      "save",
    ]) {
      expect(RunStageSchema.parse(stage)).toBe(stage);
    }
    expect(() => RunStageSchema.parse("deploy")).toThrow();
  });
});

describe("RunEventSchema 和 RunSchema", () => {
  it("接受合法运行事件", () => {
    expect(RunEventSchema.parse(validRunEvent)).toEqual(validRunEvent);
  });

  it("拒绝未知事件字段和非法事件类型", () => {
    expect(() =>
      RunEventSchema.parse({ ...validRunEvent, extra: true })
    ).toThrow();
    expect(() =>
      RunEventSchema.parse({ ...validRunEvent, type: "fake_progress" })
    ).toThrow();
  });

  it("接受合法运行并拒绝未知字段", () => {
    expect(RunSchema.parse(validRun)).toEqual(validRun);
    expect(() => RunSchema.parse({ ...validRun, extra: true })).toThrow();
  });
});

describe("RunStreamEventSchema", () => {
  it("接受全部流式事件类型", () => {
    const events = [
      {
        type: "run",
        runId: uuid,
        status: "running",
        stage: "lead",
      },
      {
        type: "stage",
        agent: "lead",
        status: "started",
        title: "分析需求",
      },
      {
        type: "stage",
        agent: "lead",
        status: "completed",
        title: "任务简报已生成",
      },
      {
        type: "activity",
        agent: "architect",
        title: "读取当前版本",
        detail: { baseVersionId: null },
      },
      {
        type: "delta",
        agent: "architect",
        stage: "architect",
        content: "采用单页多视图结构",
      },
      {
        type: "delta",
        agent: "architect",
        stage: "architect",
        content: "",
        reset: true,
      },
      {
        type: "message",
        agent: "engineer",
        content: "正在编写 app.js",
      },
      {
        type: "version",
        version: validVersion,
      },
      {
        type: "error",
        code: "MODEL_TIMEOUT",
        stage: "engineer",
        message: "模型响应超时，请重试",
      },
    ];

    for (const event of events) {
      expect(RunStreamEventSchema.parse(event)).toEqual(event);
    }
  });

  it("拒绝未知事件类型和未知字段", () => {
    expect(() =>
      RunStreamEventSchema.parse({ type: "fake_progress", title: "x" })
    ).toThrow();
    expect(() =>
      RunStreamEventSchema.parse({
        type: "stage",
        agent: "lead",
        status: "started",
        title: "分析需求",
        extra: true,
      })
    ).toThrow();
  });

  it("拒绝缺少必填字段的 run 事件", () => {
    expect(() =>
      RunStreamEventSchema.parse({ type: "run", status: "completed" })
    ).toThrow();
  });
});


