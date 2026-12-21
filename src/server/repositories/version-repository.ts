import { AppError } from "@/lib/contracts/errors";
import type { GeneratedFiles, Version } from "@/lib/contracts/version";
import { getSupabaseAdmin } from "@/server/db/client";
import { mapVersionRow } from "./mappers";

export interface CreateVersionInput {
  projectId: string;
  title: string;
  summary: string;
  parentVersionId: string | null;
  files: GeneratedFiles;
  sourceRunId: string | null;
}

export interface VersionRepository {
  createVersion(input: CreateVersionInput): Promise<Version>;
  findById(projectId: string, versionId: string): Promise<Version | null>;
  listByProject(projectId: string): Promise<Version[]>;
}

export function createVersionRepository(): VersionRepository {
  return {
    async createVersion(input) {
      const client = getSupabaseAdmin();
      const { data, error } = await client.rpc("create_project_version", {
        p_project_id: input.projectId,
        p_title: input.title,
        p_summary: input.summary,
        p_parent_version_id: input.parentVersionId,
        p_files: input.files,
        p_source_run_id: input.sourceRunId,
      });

      if (error || !data) {
        throw new AppError("INTERNAL_ERROR", "无法保存版本", 500);
      }

      return mapVersionRow(data);
    },

    async findById(projectId, versionId) {
      const client = getSupabaseAdmin();
      const { data, error } = await client
        .from("versions")
        .select("*")
        .eq("id", versionId)
        .eq("project_id", projectId)
        .maybeSingle();

      if (error) {
        throw new AppError("INTERNAL_ERROR", "无法读取版本", 500);
      }

      return data ? mapVersionRow(data) : null;
    },

    async listByProject(projectId) {
      const client = getSupabaseAdmin();
      const { data, error } = await client
        .from("versions")
        .select("*")
        .eq("project_id", projectId)
        .order("number", { ascending: false });

      if (error) {
        throw new AppError("INTERNAL_ERROR", "无法读取版本列表", 500);
      }

      return (data ?? []).map(mapVersionRow);
    },
  };
}
