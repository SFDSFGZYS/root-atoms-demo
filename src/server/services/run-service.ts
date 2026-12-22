import { AppError } from "@/lib/contracts/errors";
import type { RunStreamEvent } from "@/lib/contracts/events";
import type { Run } from "@/lib/contracts/run";
import type {
  GeneratedFiles,
  Version,
  VersionSummary,
} from "@/lib/contracts/version";
import type { AgentContext } from "@/server/agent/context";
import { runArchitect } from "@/server/agent/architect";
import { runEngineer } from "@/server/agent/engineer";
import { runLead } from "@/server/agent/lead";
import {
  runPipeline,
  type PipelineDependencies,
} from "@/server/agent/pipeline";
import { runReviewer } from "@/server/agent/reviewer";
import { validateGeneratedFiles } from "@/server/agent/validate-output";
import { chatJson } from "@/server/llm/deepseek";
import { createProjectRepository } from "@/server/repositories/project-repository";
import { createRunRepository } from "@/server/repositories/run-repository";
import { createVersionRepository } from "@/server/repositories/version-repository";
import { ndjsonStream, toRunEventInput } from "./stream";

export interface CreateRunInput {
  projectId: string;
  prompt: string;
  baseVersionId: string | null;
}

export async function createRun(input: CreateRunInput): Promise<Run> {
  // 调用方必须先通过 loadAgentContext 校验访客归属和基准版本。
  return createRunRepository().create({
    projectId: input.projectId,
    userMessage: input.prompt,
    baseVersionId: input.baseVersionId,
  });
}

export interface LoadAgentContextInput {
  visitorId: string;
  projectId: string;
  prompt: string;
  baseVersionId: string | null;
}

export async function loadAgentContext(
  input: LoadAgentContextInput
): Promise<AgentContext> {
  const projectRepository = createProjectRepository();
  const versionRepository = createVersionRepository();
  const [project, version] = await Promise.all([
    projectRepository.findOwned(input.visitorId, input.projectId),
    input.baseVersionId
      ? versionRepository.findById(input.projectId, input.baseVersionId)
      : Promise.resolve(null),
  ]);

  let baseVersion: VersionSummary | null = null;
  let baseFiles: GeneratedFiles | null = null;

  if (input.baseVersionId) {
    if (!version) {
      throw new AppError("NOT_FOUND", "基准版本不存在", 404);
    }

    baseVersion = {
      id: version.id,
      number: version.number,
      title: version.title,
      summary: version.summary,
      createdAt: version.createdAt,
    };
    baseFiles = version.files;
  }

  return {
    projectName: project.name,
    userMessage: input.prompt,
    baseVersion,
    baseFiles,
  };
}

export function streamRun(
  run: Run,
  ctx: AgentContext,
  signal?: AbortSignal
): ReadableStream<Uint8Array> {
  const runRepository = createRunRepository();
  const versionRepository = createVersionRepository();
  const deps: PipelineDependencies = {
    lead: (context, onDelta, onReset, stageSignal) =>
      runLead(context, chatJson, onDelta, onReset, stageSignal),
    architect: (context, brief, onDelta, onReset, stageSignal) =>
      runArchitect(context, brief, chatJson, onDelta, onReset, stageSignal),
    engineer: (
      context,
      brief,
      plan,
      issues,
      onDelta,
      onReset,
      stageSignal
    ) =>
      runEngineer(
        context,
        brief,
        plan,
        issues,
        chatJson,
        onDelta,
        onReset,
        stageSignal
      ),
    reviewer: (
      context,
      brief,
      plan,
      output,
      onDelta,
      onReset,
      stageSignal
    ) =>
      runReviewer(
        context,
        brief,
        plan,
        output,
        chatJson,
        onDelta,
        onReset,
        stageSignal
      ),
    validate: validateGeneratedFiles,
    versionRepo: versionRepository,
    runRepo: runRepository,
  };

  return ndjsonStream(async (send) => {
    let nextSequence = 0;
    const eventWrites: Array<Promise<void>> = [];

    const sendImmediatelyAndPersist = (event: RunStreamEvent) => {
      const eventInput = toRunEventInput(run.id, event);

      if (eventInput) {
        const sequence = nextSequence;
        nextSequence += 1;
        eventWrites.push(
          runRepository
            .appendEvent({ ...eventInput, sequence })
            .then(() => undefined)
            .catch((error) => {
              console.error("写入运行事件失败", error);
            })
        );
      }

      send(event);
      return Promise.resolve();
    };

    await runPipeline(
      { run, ctx, send: sendImmediatelyAndPersist, signal },
      deps
    );
    await Promise.all(eventWrites);
  });
}

export interface RestoreVersionInput {
  visitorId: string;
  projectId: string;
  versionId: string;
}

export async function restoreVersion(
  input: RestoreVersionInput
): Promise<Version> {
  const projectRepository = createProjectRepository();
  const versionRepository = createVersionRepository();

  await projectRepository.findOwned(input.visitorId, input.projectId);

  const source = await versionRepository.findById(
    input.projectId,
    input.versionId
  );

  if (!source) {
    throw new AppError("NOT_FOUND", "版本不存在", 404);
  }

  return versionRepository.createVersion({
    projectId: input.projectId,
    title: `回退到版本 ${source.number}`,
    summary: `复制自版本 ${source.number}：${source.title}`,
    parentVersionId: source.id,
    files: source.files,
    sourceRunId: null,
  });
}
