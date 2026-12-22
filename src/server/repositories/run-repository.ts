import { AppError } from "@/lib/contracts/errors";
import type { ErrorCode } from "@/lib/contracts/errors";
import type {
  Run,
  RunEvent,
  RunEventAgent,
  RunEventType,
  RunStage,
  RunStatus,
} from "@/lib/contracts/run";
import { getSupabaseAdmin } from "@/server/db/client";
import type { Json } from "@/server/db/types";
import { mapRunEventRow, mapRunRow } from "./mappers";

export interface CreateRunInput {
  projectId: string;
  userMessage: string;
  baseVersionId: string | null;
}

export interface AppendRunEventInput {
  runId: string;
  sequence?: number;
  agent: RunEventAgent;
  type: RunEventType;
  title: string;
  detail?: Record<string, unknown>;
}

export interface UpdateRunStatusInput {
  runId: string;
  status: RunStatus;
  currentStage?: RunStage | null;
  errorCode?: ErrorCode | null;
  errorMessage?: string | null;
  versionId?: string | null;
  completedAt?: string | null;
}

export interface RunRepository {
  create(input: CreateRunInput): Promise<Run>;
  appendEvent(input: AppendRunEventInput): Promise<RunEvent>;
  updateStatus(input: UpdateRunStatusInput): Promise<void>;
  markInterrupted(projectId: string, updatedBefore: Date): Promise<void>;
  countToday(): Promise<number>;
}

export async function countToday(): Promise<number> {
  const client = getSupabaseAdmin();
  const startOfUtcDay = new Date();
  startOfUtcDay.setUTCHours(0, 0, 0, 0);

  const { count, error } = await client
    .from("runs")
    .select("id", { count: "exact", head: true })
    .gte("created_at", startOfUtcDay.toISOString());

  if (error) {
    throw new AppError("INTERNAL_ERROR", "无法读取全站生成次数", 500);
  }

  return count ?? 0;
}
export function createRunRepository(): RunRepository {
  return {
    async create(input) {
      const client = getSupabaseAdmin();
      const { data, error } = await client
        .from("runs")
        .insert({
          project_id: input.projectId,
          user_message: input.userMessage,
          base_version_id: input.baseVersionId,
          status: "running",
          current_stage: "lead",
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new AppError("INTERNAL_ERROR", "无法创建运行", 500);
      }

      return mapRunRow(data);
    },

    async appendEvent(input) {
      const client = getSupabaseAdmin();
      let sequence = input.sequence;

      if (sequence === undefined) {
        const { data: lastEvent, error: lastEventError } = await client
          .from("run_events")
          .select("sequence")
          .eq("run_id", input.runId)
          .order("sequence", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (lastEventError) {
          throw new AppError("INTERNAL_ERROR", "无法读取运行事件序号", 500);
        }

        sequence = (lastEvent?.sequence ?? -1) + 1;
      }

      const { data, error } = await client
        .from("run_events")
        .insert({
          run_id: input.runId,
          sequence,
          agent: input.agent,
          type: input.type,
          title: input.title,
          detail: input.detail as unknown as Json,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new AppError("INTERNAL_ERROR", "无法写入运行事件", 500);
      }

      return mapRunEventRow(data);
    },

    async updateStatus(input) {
      const client = getSupabaseAdmin();
      const update: {
        status: RunStatus;
        updated_at: string;
        current_stage?: RunStage | null;
        error_code?: ErrorCode | null;
        error_message?: string | null;
        version_id?: string | null;
        completed_at?: string | null;
      } = {
        status: input.status,
        updated_at: new Date().toISOString(),
      };

      if (input.currentStage !== undefined) {
        update.current_stage = input.currentStage;
      }

      if (input.errorCode !== undefined) {
        update.error_code = input.errorCode;
      }

      if (input.errorMessage !== undefined) {
        update.error_message = input.errorMessage;
      }

      if (input.versionId !== undefined) {
        update.version_id = input.versionId;
      }

      if (input.completedAt !== undefined) {
        update.completed_at = input.completedAt;
      }

      const { error } = await client
        .from("runs")
        .update(update)
        .eq("id", input.runId)
        .select("id")
        .single();

      if (error) {
        throw new AppError("INTERNAL_ERROR", "无法更新运行状态", 500);
      }
    },

    async markInterrupted(projectId, updatedBefore) {
      const client = getSupabaseAdmin();
      const { error } = await client
        .from("runs")
        .update({
          status: "interrupted",
          current_stage: null,
          error_code: "INTERNAL_ERROR",
          error_message: "运行被中断，请重试",
          updated_at: new Date().toISOString(),
        })
        .eq("project_id", projectId)
        .eq("status", "running")
        .lt("updated_at", updatedBefore.toISOString());

      if (error) {
        throw new AppError("INTERNAL_ERROR", "无法标记中断运行", 500);
      }
    },

    countToday,
  };
}

