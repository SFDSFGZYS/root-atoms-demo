import { AppError } from "@/lib/contracts/errors";
import type { CreateProjectRequest } from "@/lib/contracts/api";
import type {
  Project,
  ProjectDetail,
  ProjectSummary,
} from "@/lib/contracts/project";
import {
  createProjectRepository,
  type ProjectRepository,
} from "@/server/repositories/project-repository";
import {
  createRunRepository,
  type RunRepository,
} from "@/server/repositories/run-repository";

export const STALE_RUN_THRESHOLD_MS = 5 * 60 * 1000;

export class ProjectService {
  constructor(
    private readonly repository: ProjectRepository,
    private readonly runRepository: Pick<RunRepository, "markInterrupted"> =
      createRunRepository()
  ) {}

  listProjects(visitorId: string): Promise<ProjectSummary[]> {
    return this.repository.listByVisitor(visitorId);
  }

  async createProject(
    visitorId: string,
    input: CreateProjectRequest
  ): Promise<Project> {
    const name = input.name?.trim() || deriveProjectName(input.prompt);

    if (!name) {
      throw new AppError("INVALID_REQUEST", "项目名称不能为空", 400);
    }

    return this.repository.create(visitorId, { name });
  }

  async assertProjectAccess(
    visitorId: string,
    projectId: string
  ): Promise<void> {
    await this.repository.findOwned(visitorId, projectId);
  }
  async getProject(
    visitorId: string,
    projectId: string
  ): Promise<ProjectDetail> {
    const detail = await this.repository.findDetail(visitorId, projectId);
    const staleBeforeMs = Date.now() - STALE_RUN_THRESHOLD_MS;
    const hasStaleRunningRun = detail.runs.some(
      (run) =>
        run.status === "running" &&
        Date.parse(run.updatedAt) <= staleBeforeMs
    );

    if (!hasStaleRunningRun) {
      return detail;
    }

    await this.runRepository.markInterrupted(
      projectId,
      new Date(staleBeforeMs)
    );
    return this.repository.findDetail(visitorId, projectId);
  }

  async renameProject(
    visitorId: string,
    projectId: string,
    name: string
  ): Promise<Project> {
    const trimmed = name.trim();

    if (!trimmed) {
      throw new AppError("INVALID_REQUEST", "项目名称不能为空", 400);
    }

    return this.repository.updateName(visitorId, projectId, trimmed);
  }

  deleteProject(visitorId: string, projectId: string): Promise<void> {
    return this.repository.delete(visitorId, projectId);
  }
}

function deriveProjectName(prompt: string): string {
  const firstLine = prompt.trim().split(/\r?\n/)[0]?.trim() ?? "";
  return firstLine.slice(0, 80);
}

export const projectService = new ProjectService(createProjectRepository());



