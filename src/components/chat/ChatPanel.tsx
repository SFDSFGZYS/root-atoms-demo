"use client";

import { useMemo, useState } from "react";
import { CircleAlert, Loader2 } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import type { RunStreamEvent } from "@/lib/contracts/events";
import type { ProjectDetail } from "@/lib/contracts/project";
import type { RunEvent, RunStatus } from "@/lib/contracts/run";
import type { AppMessages, Locale } from "@/lib/i18n/types";
import { ActivityCard, type ActivityEntry } from "@/components/activity/ActivityCard";
import { VersionCard } from "@/components/versions/VersionCard";
import { Composer } from "@/components/chat/Composer";
import { UserMessage } from "@/components/chat/UserMessage";
import { AgentMessage } from "@/components/chat/AgentMessage";
import { statusLabel } from "@/lib/client/format";

function runEventToEntry(event: RunEvent): ActivityEntry {
  return {
    agent: event.agent,
    type: event.type,
    title: event.title,
    detail: event.detail,
  };
}

function streamEventToEntry(
  event: RunStreamEvent,
  locale: Locale,
  messages: AppMessages
): ActivityEntry | null {
  switch (event.type) {
    case "run":
      return {
        agent: "system",
        type: "run",
        title: messages.chat.runStatus(statusLabel(event.status, locale)),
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
        title: messages.chat.versionSaved,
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
  const { locale, messages } = usePreferences();
  const [draft, setDraft] = useState("");
  const selectedVersion = project?.versions.find(
    (version) => version.id === selectedVersionId
  );

  const liveEntries = useMemo(
    () =>
      liveEvents
        .map((event) => streamEventToEntry(event, locale, messages))
        .filter((entry): entry is ActivityEntry => entry !== null),
    [liveEvents, locale, messages]
  );

  const examples = [
    messages.chat.examples.accounting,
    messages.chat.examples.game,
  ];
  const liveMessages = liveEvents.filter((event) => event.type === "message");
  const streamingEntries = Object.entries(streaming).filter(
    ([, content]) => content.length > 0
  );
  const displayProjectName =
    project?.project.name ?? projectName ?? messages.chat.newProjectTitle;
  const versionLabel = selectedVersion
    ? messages.chat.currentVersion(selectedVersion.number, selectedVersion.title)
    : messages.chat.noVersionSelected;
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
            <span>{messages.common.loadingContent}</span>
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
              {messages.chat.startTitle}
            </p>
            <p className="mt-1 text-xs leading-5 text-graphite-300">
              {messages.chat.startDescription}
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
              {messages.chat.noRunsTitle}
            </p>
            <p className="mt-1 text-xs leading-5 text-graphite-300">
              {messages.chat.noRunsDescription}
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
                title={messages.chat.runRecord}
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
            title={messages.chat.currentRun}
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
            project
              ? messages.chat.placeholderModify
              : messages.chat.placeholderCreate
          }
        />
      </div>
    </section>
  );
}





