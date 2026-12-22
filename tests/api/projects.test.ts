import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/contracts/errors";
import {
  CreateProjectRequestSchema,
  RenameProjectRequestSchema,
} from "@/lib/contracts/api";
import {
  ProjectDetailSchema,
  ProjectSummarySchema,
} from "@/lib/contracts/project";
import type {
  Project,
  ProjectDetail,
  ProjectSummary,
} from "@/lib/contracts/project";
import type { Run } from "@/lib/contracts/run";
import type { ProjectRepository } from "@/server/repositories/project-repository";
import { ProjectService } from "@/server/services/project-service";
import {
  errorResponse,
  parseJsonBody,
} from "@/app/api/_lib/http";

const uuid = "11111111-1111-4111-8111-111111111111";
const iso = "2026-12-21T00:00:00.000Z";

const project: Project = {
  id: uuid,
  name: "记账系统",
  createdAt: iso,
  updatedAt: iso,
};

const summary: ProjectSummary = {
  ...project,
  latestVersion: { number: 1, title: "初始版本" },
  latestRunStatus: "completed",
};

const detail: ProjectDetail = {
  project,
  versions: [],
  runs: [],
};

const runningRun: Run = {
  id: "33333333-3333-4333-8333-333333333333",
  projectId: uuid,
  userMessage: "做一个记账系统",
  baseVersionId: null,
  status: "running",
  currentStage: "engineer",
  errorCode: null,
  errorMessage: null,
  versionId: null,
  createdAt: "2026-12-21T00:00:00.000Z",
  updatedAt: "2026-12-21T00:00:00.000Z",
  completedAt: null,
  events: [],
};

function createFakeProjectRepository(): ProjectRepository {
  const projects = new Map<string, { project: Project; visitorId: string }>();
  let counter = 0;

  const repository: ProjectRepository = {
    async listByVisitor(visitorId) {
      return [...projects.values()]
        .filter((entry) => entry.visitorId === visitorId)
        .map((entry) => ({
          ...entry.project,
          latestVersion: null,
          latestRunStatus: null,
        }));
    },

    async create(visitorId, input) {
      counter += 1;
      const created: Project = {
        id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
        name: input.name,
        createdAt: iso,
        updatedAt: iso,
      };

      projects.set(created.id, { project: created, visitorId });
      return created;
    },

    async findOwned(visitorId, projectId) {
      const entry = projects.get(projectId);

      if (!entry || entry.visitorId !== visitorId) {
        throw new AppError("NOT_FOUND", "项目不存在", 404);
      }

      return entry.project;
    },

    async findDetail(visitorId, projectId) {
      const owned = await repository.findOwned(visitorId, projectId);
      return { project: owned, versions: [], runs: [] };
    },

    async updateName(visitorId, projectId, name) {
      const owned = await repository.findOwned(visitorId, projectId);
      const updated: Project = { ...owned, name, updatedAt: iso };
      projects.set(projectId, { project: updated, visitorId });
      return updated;
    },

    async delete(visitorId, projectId) {
      await repository.findOwned(visitorId, projectId);
      projects.delete(projectId);
    },
  };

  return repository;
}

const { ensureVisitorIdMock, projectServiceMock } = vi.hoisted(() => ({
  ensureVisitorIdMock: vi.fn(),
  projectServiceMock: {
    listProjects: vi.fn(),
    createProject: vi.fn(),
    getProject: vi.fn(),
    renameProject: vi.fn(),
    deleteProject: vi.fn(),
  },
}));

vi.mock("@/server/security/visitor-session", () => ({
  ensureVisitorId: ensureVisitorIdMock,
}));

vi.mock("@/server/services/project-service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/server/services/project-service")>();

  return {
    ...actual,
    projectService: projectServiceMock,
  };
});

import { GET as getProjects, POST as postProject } from "@/app/api/projects/route";
import {
  DELETE as deleteProject,
  GET as getProject,
  PATCH as patchProject,
} from "@/app/api/projects/[projectId]/route";

function jsonRequest(
  path: string,
  method: "POST" | "PATCH",
  body: string
): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body,
  });
}

describe("项目契约", () => {
  it("ProjectSummarySchema 接受摘要并拒绝未知字段", () => {
    expect(ProjectSummarySchema.parse(summary)).toEqual(summary);
    expect(() =>
      ProjectSummarySchema.parse({ ...summary, visitorId: uuid })
    ).toThrow();
  });

  it("ProjectDetailSchema 接受项目详情", () => {
    expect(ProjectDetailSchema.parse(detail)).toEqual(detail);
  });

  it("RenameProjectRequestSchema 拒绝空名称和未知字段", () => {
    expect(RenameProjectRequestSchema.parse({ name: "新名称" })).toEqual({
      name: "新名称",
    });
    expect(() => RenameProjectRequestSchema.parse({ name: "   " })).toThrow();
    expect(() =>
      RenameProjectRequestSchema.parse({ name: "新名称", admin: true })
    ).toThrow();
  });
});

describe("ProjectRepository 访客隔离", () => {
  it("访客不能读取其他访客的项目", async () => {
    const repository = createFakeProjectRepository();
    const created = await repository.create("visitor-a", { name: "A 的项目" });

    await expect(
      repository.findOwned("visitor-b", created.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("访客不能读取其他访客的项目详情", async () => {
    const repository = createFakeProjectRepository();
    const created = await repository.create("visitor-a", { name: "A 的项目" });

    await expect(
      repository.findDetail("visitor-b", created.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("访客不能重命名或删除其他访客的项目", async () => {
    const repository = createFakeProjectRepository();
    const created = await repository.create("visitor-a", { name: "A 的项目" });

    await expect(
      repository.updateName("visitor-b", created.id, "被篡改")
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      repository.delete("visitor-b", created.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("ProjectService", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("创建项目时从首条需求提取名称", async () => {
    const service = new ProjectService(createFakeProjectRepository());

    const created = await service.createProject("visitor-a", {
      prompt: "做一个可以新增、筛选和统计的记账系统。\n第二行",
      name: null,
    });

    expect(created.name).toBe("做一个可以新增、筛选和统计的记账系统。");
  });

  it("创建项目时优先使用传入名称", async () => {
    const service = new ProjectService(createFakeProjectRepository());

    const created = await service.createProject("visitor-a", {
      prompt: "做一个记账系统",
      name: "我的记账本",
    });

    expect(created.name).toBe("我的记账本");
  });

  it("重命名时去除首尾空白", async () => {
    const repository = createFakeProjectRepository();
    const service = new ProjectService(repository);
    const created = await service.createProject("visitor-a", {
      prompt: "做一个记账系统",
      name: "旧名称",
    });

    const renamed = await service.renameProject(
      "visitor-a",
      created.id,
      "  新名称  "
    );

    expect(renamed.name).toBe("新名称");
  });

  it("读取详情和删除时委托给仓储", async () => {
    const repository = createFakeProjectRepository();
    const service = new ProjectService(repository);
    const created = await service.createProject("visitor-a", {
      prompt: "做一个记账系统",
      name: "A 的项目",
    });

    await expect(service.getProject("visitor-a", created.id)).resolves.toEqual({
      project: created,
      versions: [],
      runs: [],
    });
    await expect(
      service.deleteProject("visitor-a", created.id)
    ).resolves.toBeUndefined();
    await expect(repository.findOwned("visitor-a", created.id)).rejects.toMatchObject(
      { code: "NOT_FOUND" }
    );
  });

  it("读取详情时只将超过 5 分钟的 running 运行标记为中断", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T00:05:00.000Z"));
    const staleDetail: ProjectDetail = {
      ...detail,
      runs: [runningRun],
    };
    const refreshedDetail: ProjectDetail = {
      ...detail,
      runs: [
        {
          ...runningRun,
          status: "interrupted",
          currentStage: null,
          errorCode: "INTERNAL_ERROR",
          errorMessage: "运行被中断，请重试",
        },
      ],
    };
    const repository = createFakeProjectRepository();
    const markInterrupted = vi.fn().mockResolvedValue(undefined);
    const findDetail = vi
      .spyOn(repository, "findDetail")
      .mockResolvedValueOnce(staleDetail)
      .mockResolvedValueOnce(refreshedDetail);
    const service = new ProjectService(repository, { markInterrupted });

    const result = await service.getProject("visitor-a", uuid);

    expect(markInterrupted).toHaveBeenCalledWith(
      uuid,
      new Date("2026-12-21T00:00:00.000Z")
    );
    expect(findDetail).toHaveBeenCalledTimes(2);
    expect(result).toEqual(refreshedDetail);
  });

  it("读取详情时不把 5 分钟内仍在运行的运行标记为中断", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T00:05:00.000Z"));
    const activeDetail: ProjectDetail = {
      ...detail,
      runs: [
        {
          ...runningRun,
          updatedAt: "2026-12-21T00:04:30.000Z",
        },
      ],
    };
    const repository = createFakeProjectRepository();
    const markInterrupted = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(repository, "findDetail").mockResolvedValue(activeDetail);
    const service = new ProjectService(repository, { markInterrupted });

    const result = await service.getProject("visitor-a", uuid);

    expect(markInterrupted).not.toHaveBeenCalled();
    expect(result).toEqual(activeDetail);
  });

  it("无权限读取详情时不触发运行状态更新", async () => {
    const repository = createFakeProjectRepository();
    const markInterrupted = vi.fn().mockResolvedValue(undefined);
    const service = new ProjectService(repository, { markInterrupted });

    await expect(
      service.getProject("visitor-b", uuid)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(markInterrupted).not.toHaveBeenCalled();
  });
});

describe("项目 Route Handler", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ensureVisitorIdMock.mockResolvedValue("visitor-a");
    projectServiceMock.listProjects.mockResolvedValue([summary]);
    projectServiceMock.createProject.mockResolvedValue(project);
    projectServiceMock.getProject.mockResolvedValue(detail);
    projectServiceMock.renameProject.mockResolvedValue(project);
    projectServiceMock.deleteProject.mockResolvedValue(undefined);
  });

  it("GET /api/projects 返回当前访客的项目摘要", async () => {
    const response = await getProjects();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ projects: [summary] });
    expect(projectServiceMock.listProjects).toHaveBeenCalledWith("visitor-a");
  });

  it("POST /api/projects 校验请求并返回 201", async () => {
    const request = jsonRequest(
      "/api/projects",
      "POST",
      JSON.stringify({ prompt: "做一个记账系统", name: null })
    );

    const response = await postProject(request);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ project });
    expect(projectServiceMock.createProject).toHaveBeenCalledWith("visitor-a", {
      prompt: "做一个记账系统",
      name: null,
    });
  });

  it("POST /api/projects 拒绝空提示词", async () => {
    const request = jsonRequest(
      "/api/projects",
      "POST",
      JSON.stringify({ prompt: "" })
    );

    const response = await postProject(request);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: { code: "INVALID_REQUEST", message: "请求参数不合法" },
    });
    expect(projectServiceMock.createProject).not.toHaveBeenCalled();
  });

  it("POST /api/projects 拒绝超过 64KB 的请求体", async () => {
    const request = jsonRequest(
      "/api/projects",
      "POST",
      JSON.stringify({ prompt: "a".repeat(70_000) })
    );

    const response = await postProject(request);

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: { code: "INVALID_REQUEST" },
    });
    expect(projectServiceMock.createProject).not.toHaveBeenCalled();
  });

  it("GET /api/projects/:projectId 返回项目详情", async () => {
    const response = await getProject(new Request(`http://localhost/api/projects/${uuid}`), {
      params: Promise.resolve({ projectId: uuid }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(detail);
    expect(projectServiceMock.getProject).toHaveBeenCalledWith("visitor-a", uuid);
  });

  it("GET /api/projects/:projectId 对无权限项目返回 404", async () => {
    projectServiceMock.getProject.mockRejectedValue(
      new AppError("NOT_FOUND", "项目不存在", 404)
    );

    const response = await getProject(new Request(`http://localhost/api/projects/${uuid}`), {
      params: Promise.resolve({ projectId: uuid }),
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "NOT_FOUND", message: "项目不存在" },
    });
  });

  it("PATCH /api/projects/:projectId 重命名项目", async () => {
    const request = jsonRequest(
      `/api/projects/${uuid}`,
      "PATCH",
      JSON.stringify({ name: "新名称" })
    );

    const response = await patchProject(request, {
      params: Promise.resolve({ projectId: uuid }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ project });
    expect(projectServiceMock.renameProject).toHaveBeenCalledWith(
      "visitor-a",
      uuid,
      "新名称"
    );
  });

  it("DELETE /api/projects/:projectId 返回 204", async () => {
    const response = await deleteProject(
      new Request(`http://localhost/api/projects/${uuid}`, { method: "DELETE" }),
      { params: Promise.resolve({ projectId: uuid }) }
    );

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(projectServiceMock.deleteProject).toHaveBeenCalledWith("visitor-a", uuid);
  });
});

describe("HTTP 辅助函数", () => {
  it("parseJsonBody 返回校验后的数据", async () => {
    const request = jsonRequest(
      "/api/projects",
      "POST",
      JSON.stringify({ prompt: "做一个记账系统" })
    );

    await expect(
      parseJsonBody(request, CreateProjectRequestSchema)
    ).resolves.toEqual({ prompt: "做一个记账系统", name: null });
  });

  it("parseJsonBody 拒绝非法 JSON 和未知字段", async () => {
    const invalidJson = jsonRequest("/api/projects", "POST", "{");
    await expect(
      parseJsonBody(invalidJson, CreateProjectRequestSchema)
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });

    const unknownField = jsonRequest(
      "/api/projects",
      "POST",
      JSON.stringify({ prompt: "做一个记账系统", admin: true })
    );
    await expect(
      parseJsonBody(unknownField, CreateProjectRequestSchema)
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("parseJsonBody 拒绝 Content-Length 超限的请求", async () => {
    const request = new Request("http://localhost/api/projects", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": String(70 * 1024),
      },
      body: "{}",
    });

    await expect(
      parseJsonBody(request, CreateProjectRequestSchema)
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });
  });
  it("errorResponse 映射 AppError", async () => {
    const response = errorResponse(
      new AppError("NOT_FOUND", "项目不存在", 404)
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "NOT_FOUND", message: "项目不存在" },
    });
  });

  it("errorResponse 将未知错误映射为 INTERNAL_ERROR", async () => {
    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    const response = errorResponse(new Error("boom"));

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: { code: "INTERNAL_ERROR", message: "服务器开小差了" },
    });
    consoleSpy.mockRestore();
  });
});


