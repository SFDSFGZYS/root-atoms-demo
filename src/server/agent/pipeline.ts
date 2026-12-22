import { AppError } from "@/lib/contracts/errors";
import type { ErrorCode } from "@/lib/contracts/errors";
import type { RunStreamEvent } from "@/lib/contracts/events";
import type { Run, RunStage } from "@/lib/contracts/run";
import { GeneratedFilesSchema } from "@/lib/contracts/version";
import type { GeneratedFiles, Version } from "@/lib/contracts/version";
import type { RunRepository } from "@/server/repositories/run-repository";
import type { VersionRepository } from "@/server/repositories/version-repository";
import type { AgentContext } from "./context";
import type { ArchitectOutput, EngineerOutput, LeadOutput, ReviewIssue } from "./schemas";
import type { ValidationIssue } from "./validate-output";

export interface PipelineDependencies {
  lead: (
    ctx: AgentContext,
    onDelta: StageDeltaHandler,
    onReset: StageResetHandler,
    signal?: AbortSignal
  ) => Promise<LeadOutput>;
  architect: (
    ctx: AgentContext,
    brief: LeadOutput,
    onDelta: StageDeltaHandler,
    onReset: StageResetHandler,
    signal?: AbortSignal
  ) => Promise<ArchitectOutput>;
  engineer: (
    ctx: AgentContext,
    brief: LeadOutput,
    plan: ArchitectOutput,
    issues: ReviewIssue[],
    onDelta: StageDeltaHandler,
    onReset: StageResetHandler,
    signal?: AbortSignal
  ) => Promise<EngineerOutput>;
  reviewer: (
    ctx: AgentContext,
    brief: LeadOutput,
    plan: ArchitectOutput,
    output: EngineerOutput,
    onDelta: StageDeltaHandler,
    onReset: StageResetHandler,
    signal?: AbortSignal
  ) => Promise<{
    approved: boolean;
    summary: string;
    issues: ReviewIssue[];
  }>;
  validate: (files: GeneratedFiles) => {
    ok: boolean;
    issues: ValidationIssue[];
  };
  versionRepo: VersionRepository;
  runRepo: RunRepository;
}

export interface PipelineInput {
  run: Run;
  ctx: AgentContext;
  send: (event: RunStreamEvent) => Promise<void>;
  signal?: AbortSignal;
}

export interface PipelineResult {
  status: "completed" | "failed" | "interrupted";
  errorCode?: ErrorCode;
  errorMessage?: string;
  version?: Version;
}

export type StageDeltaHandler = (content: string) => void;
export type StageResetHandler = () => void;

type ModelStage = "lead" | "architect" | "engineer" | "reviewer";

function toGeneratedFiles(output: EngineerOutput): GeneratedFiles {
  const parsed = GeneratedFilesSchema.safeParse(
    Object.fromEntries(output.files.map((file) => [file.path, file.content]))
  );

  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED", "生成文件结构不合法", 422);
  }

  return parsed.data;
}

function toReviewIssues(issues: ValidationIssue[]): ReviewIssue[] {
  return issues.map((issue) => ({
    severity: "blocker",
    file: issue.file,
    message: issue.message,
  }));
}

function formatIssues(issues: ValidationIssue[]): string {
  return issues.map((issue) => `${issue.file}: ${issue.message}`).join("；");
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  return new AppError("INTERNAL_ERROR", "运行失败，请重试", 500);
}

export async function runPipeline(
  input: PipelineInput,
  deps: PipelineDependencies
): Promise<PipelineResult> {
  const { run, ctx, send, signal } = input;
  let currentStage: RunStage = "lead";
  let repairUsed = false;

  const createDeltaHandler = (stage: ModelStage): StageDeltaHandler => {
    return (content: string) => {
      if (!content || signal?.aborted) {
        return;
      }

      void send({
        type: "delta",
        agent: stage,
        stage,
        content,
      }).catch((error) => {
        console.error("发送模型流式增量失败", error);
      });
    };
  };

  const createResetHandler = (stage: ModelStage): StageResetHandler => {
    return () => {
      if (signal?.aborted) {
        return;
      }

      void send({
        type: "delta",
        agent: stage,
        stage,
        content: "",
        reset: true,
      }).catch((error) => {
        console.error("发送模型重试 reset 事件失败", error);
      });
    };
  };

  try {
    await send({
      type: "run",
      runId: run.id,
      status: "running",
      stage: "lead",
    });

    currentStage = "lead";
    await send({
      type: "stage",
      agent: "lead",
      status: "started",
      title: "分析需求",
    });
    await send({
      type: "activity",
      agent: "lead",
      title: "读取当前项目",
      detail: { baseVersionId: ctx.baseVersion?.id ?? null },
    });
    const brief = await deps.lead(
      ctx,
      createDeltaHandler("lead"),
      createResetHandler("lead"),
      signal
    );
    await send({ type: "message", agent: "lead", content: brief.brief });
    await send({
      type: "stage",
      agent: "lead",
      status: "completed",
      title: "任务简报已生成",
    });

    currentStage = "architect";
    await send({
      type: "stage",
      agent: "architect",
      status: "started",
      title: "规划文件",
    });
    const plan = await deps.architect(
      ctx,
      brief,
      createDeltaHandler("architect"),
      createResetHandler("architect"),
      signal
    );
    await send({ type: "message", agent: "architect", content: plan.approach });
    await send({
      type: "stage",
      agent: "architect",
      status: "completed",
      title: "文件计划已生成",
    });

    currentStage = "engineer";
    await send({
      type: "stage",
      agent: "engineer",
      status: "started",
      title: "编写代码",
    });
    let output = await deps.engineer(
      ctx,
      brief,
      plan,
      [],
      createDeltaHandler("engineer"),
      createResetHandler("engineer"),
      signal
    );
    await send({
      type: "message",
      agent: "engineer",
      content: output.changeSummary,
    });
    await send({
      type: "stage",
      agent: "engineer",
      status: "completed",
      title: "代码已生成",
    });

    const repair = async (
      issues: ReviewIssue[],
      reason: string
    ): Promise<EngineerOutput> => {
      if (repairUsed) {
        throw new AppError("VALIDATION_FAILED", "修复次数已达上限", 422);
      }

      repairUsed = true;
      await send({
        type: "stage",
        agent: "engineer",
        status: "started",
        title: "修复代码",
      });
      await send({
        type: "activity",
        agent: "engineer",
        title: "根据问题修复",
        detail: { reason, issues },
      });
      const repaired = await deps.engineer(
        ctx,
        brief,
        plan,
        issues,
        createDeltaHandler("engineer"),
        createResetHandler("engineer"),
        signal
      );
      await send({
        type: "message",
        agent: "engineer",
        content: repaired.changeSummary,
      });
      await send({
        type: "stage",
        agent: "engineer",
        status: "completed",
        title: "修复完成",
      });
      return repaired;
    };

    currentStage = "validate";
    await send({
      type: "stage",
      agent: "system",
      status: "started",
      title: "确定性校验",
    });
    let validation = deps.validate(toGeneratedFiles(output));

    if (!validation.ok) {
      await send({
        type: "activity",
        agent: "system",
        title: "确定性校验发现问题",
        detail: { issues: validation.issues },
      });
      output = await repair(toReviewIssues(validation.issues), "确定性校验");
      validation = deps.validate(toGeneratedFiles(output));

      if (!validation.ok) {
        throw new AppError(
          "VALIDATION_FAILED",
          formatIssues(validation.issues),
          422
        );
      }
    }

    await send({
      type: "stage",
      agent: "system",
      status: "completed",
      title: "确定性校验通过",
    });

    currentStage = "reviewer";
    await send({
      type: "stage",
      agent: "reviewer",
      status: "started",
      title: "检查结果",
    });
    let review = await deps.reviewer(
      ctx,
      brief,
      plan,
      output,
      createDeltaHandler("reviewer"),
      createResetHandler("reviewer"),
      signal
    );
    await send({ type: "message", agent: "reviewer", content: review.summary });
    const blockers = review.issues.filter(
      (issue) => issue.severity === "blocker"
    );

    if (!review.approved && blockers.length > 0) {
      if (!repairUsed) {
        await send({
          type: "activity",
          agent: "reviewer",
          title: "请求修复",
          detail: { issues: blockers },
        });
        output = await repair(blockers, "Reviewer");
        validation = deps.validate(toGeneratedFiles(output));

        if (!validation.ok) {
          throw new AppError(
            "VALIDATION_FAILED",
            formatIssues(validation.issues),
            422
          );
        }

        review = await deps.reviewer(
          ctx,
          brief,
          plan,
          output,
          createDeltaHandler("reviewer"),
          createResetHandler("reviewer"),
          signal
        );
        await send({
          type: "message",
          agent: "reviewer",
          content: review.summary,
        });
      }

      if (
        !review.approved &&
        review.issues.some((issue) => issue.severity === "blocker")
      ) {
        throw new AppError("REVIEW_REJECTED", review.summary, 422);
      }
    }

    await send({
      type: "stage",
      agent: "reviewer",
      status: "completed",
      title: review.approved ? "审核通过" : "审核完成（仅有警告）",
    });

    currentStage = "save";
    await send({
      type: "stage",
      agent: "system",
      status: "started",
      title: "保存版本",
    });
    const version = await deps.versionRepo.createVersion({
      projectId: run.projectId,
      title: output.versionTitle,
      summary: output.changeSummary,
      parentVersionId: run.baseVersionId,
      files: toGeneratedFiles(output),
      sourceRunId: run.id,
    });
    await send({ type: "version", version });
    await send({
      type: "stage",
      agent: "system",
      status: "completed",
      title: "版本已保存",
    });

    try {
      await deps.runRepo.updateStatus({
        runId: run.id,
        status: "completed",
        currentStage: null,
        errorCode: null,
        errorMessage: null,
        versionId: version.id,
        completedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("更新运行完成状态失败", error);
    }

    await send({
      type: "run",
      runId: run.id,
      status: "completed",
      stage: null,
    });

    return { status: "completed", version };
  } catch (error) {
    if (signal?.aborted) {
      try {
        await send({
          type: "run",
          runId: run.id,
          status: "interrupted",
          stage: currentStage,
        });
      } catch {
        // 客户端已经断开时仍要更新运行状态。
      }

      try {
        await deps.runRepo.updateStatus({
          runId: run.id,
          status: "interrupted",
          currentStage,
          errorCode: null,
          errorMessage: "运行已停止",
          completedAt: new Date().toISOString(),
        });
      } catch (updateError) {
        console.error("更新运行中断状态失败", updateError);
      }

      return {
        status: "interrupted",
        errorMessage: "运行已停止",
      };
    }

    const appError = toAppError(error);

    try {
      await send({
        type: "error",
        code: appError.code,
        stage: currentStage,
        message: appError.message,
      });
      await send({
        type: "run",
        runId: run.id,
        status: "failed",
        stage: currentStage,
      });
    } catch {
      // 客户端可能已经断开，错误仍会写入运行状态。
    }

    try {
      await deps.runRepo.updateStatus({
        runId: run.id,
        status: "failed",
        currentStage: currentStage,
        errorCode: appError.code,
        errorMessage: appError.message,
        completedAt: new Date().toISOString(),
      });
    } catch (updateError) {
      console.error("更新运行失败状态失败", updateError);
    }

    return {
      status: "failed",
      errorCode: appError.code,
      errorMessage: appError.message,
    };
  }
}

