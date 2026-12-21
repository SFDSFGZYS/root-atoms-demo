import { AppError } from "@/lib/contracts/errors";
import type { Project } from "@/lib/contracts/project";
import type { Run, RunEvent } from "@/lib/contracts/run";
import { GeneratedFilesSchema } from "@/lib/contracts/version";
import type { GeneratedFiles, Version } from "@/lib/contracts/version";
import type {
  ProjectRow,
  RunEventRow,
  RunRow,
  VersionRow,
} from "@/server/db/types";

export function mapProjectRow(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapVersionRow(row: VersionRow): Version {
  const files = GeneratedFilesSchema.safeParse(row.files);

  if (!files.success) {
    throw new AppError("INTERNAL_ERROR", "版本文件结构异常", 500);
  }

  return {
    id: row.id,
    projectId: row.project_id,
    number: row.number,
    title: row.title,
    summary: row.summary,
    parentVersionId: row.parent_version_id,
    files: files.data as GeneratedFiles,
    sourceRunId: row.source_run_id,
    createdAt: row.created_at,
  };
}

export function mapRunEventRow(row: RunEventRow): RunEvent {
  return {
    id: row.id,
    runId: row.run_id,
    sequence: row.sequence,
    agent: row.agent,
    type: row.type,
    title: row.title,
    detail: row.detail,
    createdAt: row.created_at,
  };
}

export function mapRunRow(row: RunRow, events: RunEvent[] = []): Run {
  return {
    id: row.id,
    projectId: row.project_id,
    userMessage: row.user_message,
    baseVersionId: row.base_version_id,
    status: row.status,
    currentStage: row.current_stage,
    errorCode: row.error_code,
    errorMessage: row.error_message,
    versionId: row.version_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    events,
  };
}
