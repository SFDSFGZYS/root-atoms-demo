"use client";

import { useMemo, useState } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import type { RunStreamEvent } from "@/lib/contracts/events";
import type { ProjectDetail } from "@/lib/contracts/project";
import type { RunEvent, RunStatus } from "@/lib/contracts/run";
import { ActivityCard, type ActivityEntry } from "@/components/activity/ActivityCard";
import { VersionCard } from "@/components/versions/VersionCard";
import { Composer } from "@/components/chat/Composer";
import { UserMessage } from "@/components/chat/UserMessage";
import { AgentMessage } from "@/components/chat/AgentMessage";
import { statusLabel } from "@/lib/client/format";

const examples = [
  "做一个可以搜索目的地、查看天气并规划多日路线的旅行规划系统。",
  "做一个可以记录收支、分类筛选并查看月度汇总的记账系统。",
  "做一个可以移动、碰撞和计分的休闲小游戏。",
];

function runEventToEntry(event: RunEvent): ActivityEntry {
  return {
    agent: event.agent,
    type: event.type,
    title: event.title,
    detail: event.detail,
  };
}

function streamEventToEntry(event: RunStreamEvent): ActivityEntry | null {
  switch (event.type) {
    case "run":
      return {
        agent: "system",
        type: "run",
        title: `运行状态：${statusLabel(event.status)}`,
        detail: { stage: event.stage },
      };
    case "stage":
      return {
        agent: event.agent,
        type: event.status === "started" ? "stage_started" : "stage_completed",
        title: event.title,
      };
    case "activity":
      return {
        agent: event.agent,
        type: "activity",
        title: event.title,
        detail: event.detail,
      };
    case "delta":
      return null;
    case "message":
      return null;
    case "version":
      return {
        agent: "system",
        type: "version",
        title: "版本已保存",
        detail: { versionId: event.version.id, number: event.version.number },
      };
    case "error":
      return {
        agent: "system",
        type: "error",
        title: event.message,
        detail: { code: event.code, stage: event.stage },
      };
  }
}

function messageContent(event: RunEvent): string {
  return typeof event.detail.content === "string"
    ? event.detail.content
    : event.title;
}

export function ChatPanel({
  project,
  loading,
  detailLoading = false,
  projectName,
  selectedVersionId,
  livePrompt,
  liveEvents,
  streaming,
  isRunning,
  error,
  focusSignal = 0,
  onSubmit,
  onStop,
  onSelectVersion,
  onContinueVersion,
  onRestoreVersion,
}: {
  project: ProjectDetail | null;
  loading: boolean;
  detailLoading?: boolean;
  projectName?: string | null;
  selectedVersionId: string | null;
  livePrompt: string | null;
  liveEvents: RunStreamEvent[];
  streaming: Record<string, string>;
  isRunning: boolean;
  error: string | null;
  focusSignal?: number;
  onSubmit: (prompt: string) => void;
  onStop: () => void;
  onSelectVersion: (versionId: string) => void;
  onContinueVersion: (versionId: string) => void;
  onRestoreVersion: (versionId: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const selectedVersion = project?.versions.find(
    (version) => version.id === selectedVersionId
  );

  const liveEntries = useMemo(
    () =>
      liveEvents
        .map(streamEventToEntry)
        .filter((entry): entry is ActivityEntry => entry !== null),
    [liveEvents]
  );

  const liveMessages = liveEvents.filter((event) => event.type === "message");
  const streamingEntries = Object.entries(streaming).filter(
    ([, content]) => content.length > 0
  );
  const displayProjectName = project?.project.name ?? projectName ?? "新项目";
  const versionLabel = selectedVersion
    ? `当前版本：版本 ${selectedVersion.number} · ${selectedVersion.title}`
    : "尚未选择版本";
  const liveVersionEvent = liveEvents.find((event) => event.type === "version");
  const liveVersion =
    liveVersionEvent?.type === "version" ? liveVersionEvent.version : null;
  const liveRunEvent = liveEvents.findLast((event) => event.type === "run");
  const liveStatus: RunStatus =
    liveRunEvent?.type === "run"
      ? liveRunEvent.status
      : isRunning
        ? "running"
        : "completed";

  const submit = () => {
    const value = draft.trim();

    if (!value) {
      return;
    }

    onSubmit(value);
    setDraft("");
  };

  const persistedRuns = [...(project?.runs ?? [])].reverse();

  return (
    <section className="flex min-h-0 flex-col border-r border-graphite-800 bg-graphite-900/40">
      <header className="border-b border-graphite-800 px-4 py-3">
        <p
          className="truncate text-sm font-semibold text-cream-100"
          title={displayProjectName}
        >
          {displayProjectName}
        </p>
        <p
          className="mt-0.5 truncate text-[11px] text-graphite-300"
          title={versionLabel}
        >
          {versionLabel}
        </p>
      </header>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {detailLoading ? (
          <div
            role="status"
            className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-graphite-700 py-12 text-xs text-graphite-300"
          >
            <Loader2 size={18} className="animate-spin text-ember-500" />
            <span>正在加载项目内容…</span>
          </div>
        ) : null}

        {error && !livePrompt ? (
          <div className="flex items-start gap-2 rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-red-200">
            <CircleAlert size={14} className="mt-0.5 shrink-0" />
            <p className="min-w-0 break-words">{error}</p>
          </div>
        ) : null}

        {!project && !detailLoading && !livePrompt && !isRunning ? (
          <div className="rounded-md border border-dashed border-graphite-700 p-4">
            <p className="text-sm font-medium text-cream-100">
              从一个想法开始
            </p>
            <p className="mt-1 text-xs leading-5 text-graphite-300">
              描述你想构建的系统，Agent 团队会完成规划、编码、校验和版本交付。
            </p>
            <div className="mt-3 space-y-2">
              {examples.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setDraft(example)}
                  className="w-full rounded-md border border-graphite-700 bg-graphite-900 px-3 py-2 text-left text-xs leading-5 text-graphite-300 transition-colors hover:border-graphite-600 hover:text-cream-100"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {project && persistedRuns.length === 0 && !livePrompt && !isRunning ? (
          <div className="rounded-md border border-dashed border-graphite-700 p-4">
            <p className="text-sm font-medium text-cream-100">
              还没有运行记录
            </p>
            <p className="mt-1 text-xs leading-5 text-graphite-300">
              描述修改需求并提交，开始第一次构建。
            </p>
          </div>
        ) : null}

        {persistedRuns.map((run) => {
          const version = project?.versions.find(
            (item) => item.id === run.versionId
          );

          return (
            <div key={run.id} className="space-y-3">
              <UserMessage content={run.userMessage} />
              {run.events
                .filter((event) => event.type === "message")
                .map((event) => (
                  <AgentMessage
                    key={event.id}
                    agent={event.agent}
                    content={messageContent(event)}
                  />
                ))}
              <ActivityCard
                title="运行记录"
                agent="system"
                status={run.status}
                events={run.events.map(runEventToEntry)}
                error={run.errorMessage}
              />
              {version ? (
                <VersionCard
                  version={version}
                  onSelect={onSelectVersion}
                  onContinue={onContinueVersion}
                  onRestore={onRestoreVersion}
                />
              ) : null}
            </div>
          );
        })}

        {livePrompt ? <UserMessage content={livePrompt} /> : null}

        {liveMessages.map((event, index) =>
          event.type === "message" ? (
            <AgentMessage
              key={`live-message-${index}`}
              agent={event.agent}
              content={event.content}
            />
          ) : null
        )}

        {streamingEntries.map(([agent, content]) => (
          <AgentMessage
            key={`streaming-${agent}`}
            agent={agent}
            content={content}
            streaming
          />
        ))}

        {livePrompt || liveEntries.length > 0 ? (
          <ActivityCard
            title="本次运行"
            agent="system"
            status={liveStatus}
            events={liveEntries}
            error={error}
          />
        ) : null}

        {liveVersion ? (
          <VersionCard
            version={liveVersion}
            onSelect={onSelectVersion}
            onContinue={onContinueVersion}
          />
        ) : null}
      </div>

      <div className="border-t border-graphite-800 p-3">
        <Composer
          value={draft}
          disabled={loading || detailLoading}
          onChange={setDraft}
          onSubmit={submit}
          onStop={onStop}
          isRunning={isRunning}
          focusSignal={focusSignal}
          placeholder={
            project ? "描述你想修改的内容…" : "描述你想构建的系统"
          }
        />
      </div>
    </section>
  );
}





