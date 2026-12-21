import { AppError } from "@/lib/contracts/errors";
import type {
  Project,
  ProjectDetail,
  ProjectSummary,
} from "@/lib/contracts/project";
import type { RunEvent, RunStatus } from "@/lib/contracts/run";
import { getSupabaseAdmin } from "@/server/db/client";
import type { RunEventRow } from "@/server/db/types";
import {
  mapProjectRow,
  mapRunEventRow,
  mapRunRow,
  mapVersionRow,
} from "./mappers";

export interface CreateProjectInput {
  name: string;
}

export interface ProjectRepository {
  listByVisitor(visitorId: string): Promise<ProjectSummary[]>;
  create(
    visitorId: string,
    input: CreateProjectInput
  ): Promise<Project>;
  findOwned(visitorId: string, projectId: string): Promise<Project>;
  findDetail(
    visitorId: string,
    projectId: string
  ): Promise<ProjectDetail>;
  updateName(
    visitorId: string,
    projectId: string,
    name: string
  ): Promise<Project>;
  delete(visitorId: string, projectId: string): Promise<void>;
}

type DbClient = ReturnType<typeof getSupabaseAdmin>;

async function getOwnedProject(
  client: DbClient,
  visitorId: string,
  projectId: string
): Promise<Project> {
  const { data, error } = await client
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .eq("visitor_id", visitorId)
    .maybeSingle();

  if (error) {
    throw new AppError("INTERNAL_ERROR", "无法读取项目", 500);
  }

  if (!data) {
    throw new AppError("NOT_FOUND", "项目不存在", 404);
  }

  return mapProjectRow(data);
}

async function listByVisitor(
  visitorId: string
): Promise<ProjectSummary[]> {
  const client = getSupabaseAdmin();
  const { data: projectRows, error } = await client
    .from("projects")
    .select("*")
    .eq("visitor_id", visitorId)
    .order("updated_at", { ascending: false });

  if (error) {
    throw new AppError("INTERNAL_ERROR", "无法读取项目列表", 500);
  }

  if (!projectRows || projectRows.length === 0) {
    return [];
  }

  const projectIds = projectRows.map((row) => row.id);
  const [versionsResult, runsResult] = await Promise.all([
    client
      .from("versions")
      .select("*")
      .in("project_id", projectIds)
      .order("number", { ascending: false }),
    client
      .from("runs")
      .select("*")
      .in("project_id", projectIds)
      .order("created_at", { ascending: false }),
  ]);

  if (versionsResult.error || runsResult.error) {
    throw new AppError("INTERNAL_ERROR", "无法读取项目摘要", 500);
  }

  const latestVersions = new Map<
    string,
    { number: number; title: string }
  >();

  for (const row of versionsResult.data ?? []) {
    if (!latestVersions.has(row.project_id)) {
      latestVersions.set(row.project_id, {
        number: row.number,
        title: row.title,
      });
    }
  }

  const latestRuns = new Map<string, RunStatus>();

  for (const row of runsResult.data ?? []) {
    if (!latestRuns.has(row.project_id)) {
      latestRuns.set(row.project_id, row.status);
    }
  }

  return projectRows.map((row) => ({
    ...mapProjectRow(row),
    latestVersion: latestVersions.get(row.id) ?? null,
    latestRunStatus: latestRuns.get(row.id) ?? null,
  }));
}

async function create(
  visitorId: string,
  input: CreateProjectInput
): Promise<Project> {
  const client = getSupabaseAdmin();
  const { data, error } = await client
    .from("projects")
    .insert({ visitor_id: visitorId, name: input.name })
    .select("*")
    .single();

  if (error || !data) {
    throw new AppError("INTERNAL_ERROR", "无法创建项目", 500);
  }

  return mapProjectRow(data);
}

async function findOwned(
  visitorId: string,
  projectId: string
): Promise<Project> {
  const client = getSupabaseAdmin();
  return getOwnedProject(client, visitorId, projectId);
}

async function findDetail(
  visitorId: string,
  projectId: string
): Promise<ProjectDetail> {
  const client = getSupabaseAdmin();
  const project = await getOwnedProject(client, visitorId, projectId);
  const [versionsResult, runsResult] = await Promise.all([
    client
      .from("versions")
      .select("*")
      .eq("project_id", projectId)
      .order("number", { ascending: false }),
    client
      .from("runs")
      .select("*")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
  ]);

  if (versionsResult.error || runsResult.error) {
    throw new AppError("INTERNAL_ERROR", "无法读取项目详情", 500);
  }

  const runRows = runsResult.data ?? [];
  const runIds = runRows.map((row) => row.id);
  let eventRows: RunEventRow[] = [];

  if (runIds.length > 0) {
    const { data, error } = await client
      .from("run_events")
      .select("*")
      .in("run_id", runIds)
      .order("sequence", { ascending: true });

    if (error) {
      throw new AppError("INTERNAL_ERROR", "无法读取运行事件", 500);
    }

    eventRows = data ?? [];
  }

  const eventsByRun = new Map<string, RunEvent[]>();

  for (const row of eventRows) {
    const events = eventsByRun.get(row.run_id) ?? [];
    events.push(mapRunEventRow(row));
    eventsByRun.set(row.run_id, events);
  }

  return {
    project,
    versions: (versionsResult.data ?? []).map(mapVersionRow),
    runs: runRows.map((row) => mapRunRow(row, eventsByRun.get(row.id) ?? [])),
  };
}

async function updateName(
  visitorId: string,
  projectId: string,
  name: string
): Promise<Project> {
  const client = getSupabaseAdmin();
  const { data, error } = await client
    .from("projects")
    .update({ name, updated_at: new Date().toISOString() })
    .eq("id", projectId)
    .eq("visitor_id", visitorId)
    .select("*")
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new AppError("NOT_FOUND", "项目不存在", 404);
    }

    throw new AppError("INTERNAL_ERROR", "无法更新项目", 500);
  }

  if (!data) {
    throw new AppError("NOT_FOUND", "项目不存在", 404);
  }

  return mapProjectRow(data);
}

async function deleteProject(
  visitorId: string,
  projectId: string
): Promise<void> {
  const client = getSupabaseAdmin();
  const { data, error } = await client
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("visitor_id", visitorId)
    .select("id")
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw new AppError("NOT_FOUND", "项目不存在", 404);
    }

    throw new AppError("INTERNAL_ERROR", "无法删除项目", 500);
  }

  if (!data) {
    throw new AppError("NOT_FOUND", "项目不存在", 404);
  }
}

export function createProjectRepository(): ProjectRepository {
  return {
    listByVisitor,
    create,
    findOwned,
    findDetail,
    updateName,
    delete: deleteProject,
  };
}
