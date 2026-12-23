"use client";

import { useMemo, useRef, useState } from "react";
import {
  Copy,
  Loader2,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { LocaleToggle } from "@/components/preferences/LocaleToggle";
import { ThemeToggle } from "@/components/preferences/ThemeToggle";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { ProjectSidebar } from "@/components/projects/ProjectSidebar";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { PreviewPane, type DeviceWidth } from "@/components/preview/PreviewPane";
import { SourcePane } from "@/components/source/SourcePane";
import { VersionSelect } from "@/components/versions/VersionSelect";
import { IconButton } from "@/components/ui/IconButton";
import { Tabs } from "@/components/ui/Tabs";
import { useProject } from "@/hooks/useProject";
import { useRunStream } from "@/hooks/useRunStream";
import type { GeneratedFiles } from "@/lib/contracts/version";

type WorkspaceTab = "preview" | "source";

export default function Home() {
  const { messages, sidebarCollapsed, toggleSidebar } = usePreferences();
  const project = useProject();
  const run = useRunStream();
  const [tab, setTab] = useState<WorkspaceTab>("preview");
  const [device, setDevice] = useState<DeviceWidth>("desktop");
  const [sourceFile, setSourceFile] =
    useState<keyof GeneratedFiles>("index.html");
  const [previewKey, setPreviewKey] = useState(0);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [composerFocus, setComposerFocus] = useState(0);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const pendingSubmitRef = useRef<number | null>(null);
  const submitTokenRef = useRef(0);

  const selectedVersion =
    project.detail?.versions.find(
      (version) => version.id === project.selectedVersionId
    ) ??
    project.detail?.versions[0] ??
    null;
  const files = selectedVersion?.files ?? null;
  const selectedProject =
    project.projects.find((item) => item.id === project.selectedProjectId) ??
    null;
  const selectedProjectName =
    project.detail?.project.name ?? selectedProject?.name ?? null;
  const liveRunEvent = run.events.find((event) => event.type === "run");
  const liveRunId = liveRunEvent?.type === "run" ? liveRunEvent.runId : null;
  const liveRunPersisted =
    liveRunId !== null &&
    project.detail?.runs.some((item) => item.id === liveRunId) === true;
  const livePrompt = liveRunPersisted
    ? null
    : run.currentPrompt ?? pendingPrompt;
  const liveEvents = liveRunPersisted ? [] : run.events;
  const liveStreaming = liveRunPersisted ? {} : run.streaming;
  const isBusy = run.isRunning || pendingPrompt !== null;

  const liveStage = useMemo(() => {
    for (let index = run.events.length - 1; index >= 0; index -= 1) {
      const event = run.events[index];

      if (event.type === "stage") {
        return event.title;
      }

      if (event.type === "run") {
        return event.stage;
      }
    }

    return null;
  }, [run.events]);

  const cancelPendingSubmit = () => {
    submitTokenRef.current += 1;
    pendingSubmitRef.current = null;
    setPendingPrompt(null);
  };

  const handleSelectProject = (projectId: string) => {
    run.stop();
    run.reset();
    cancelPendingSubmit();
    void project.selectProject(projectId);
    setTab("preview");
    setPreviewError(null);
  };

  const handleNewProject = () => {
    run.stop();
    run.reset();
    cancelPendingSubmit();
    project.clearSelection();
    setTab("preview");
    setPreviewError(null);
    setComposerFocus((value) => value + 1);
  };

  const handleSubmit = async (prompt: string) => {
    if (pendingSubmitRef.current !== null) {
      return;
    }

    const token = submitTokenRef.current + 1;
    submitTokenRef.current = token;
    pendingSubmitRef.current = token;
    run.reset();
    setPendingPrompt(prompt);
    setTab("preview");
    setPreviewError(null);

    try {
      if (!project.selectedProjectId) {
        const created = await project.createProject(prompt);

        if (submitTokenRef.current !== token) {
          return;
        }

        await run.submit({
          projectId: created.id,
          prompt,
          baseVersionId: null,
          onSettled: async () => {
            await Promise.allSettled([
              project.refreshProjects(),
              project.selectProject(created.id),
            ]);
          },
        });
      } else {
        const projectId = project.selectedProjectId;
        const baseVersionId = project.selectedVersionId;

        await run.submit({
          projectId,
          prompt,
          baseVersionId,
          onSettled: async () => {
            await Promise.allSettled([
              project.refreshProjects(),
              project.refreshDetail(),
            ]);
          },
        });
      }
    } catch {
      // useProject 已记录错误，ChatPanel 会显示。
    } finally {
      if (pendingSubmitRef.current === token) {
        pendingSubmitRef.current = null;
        setPendingPrompt(null);
      }
    }
  };

  const handleStop = () => {
    const hasPendingSubmit = pendingSubmitRef.current !== null;
    cancelPendingSubmit();

    if (hasPendingSubmit && !run.isRunning) {
      return;
    }

    run.stop();
    void project.refreshDetail();
  };

  const handleSelectVersion = (versionId: string) => {
    project.selectVersion(versionId);
    setTab("preview");
    setPreviewError(null);
  };

  const handleContinueVersion = (versionId: string) => {
    project.selectVersion(versionId);
    setTab("preview");
    setPreviewError(null);
    setComposerFocus((value) => value + 1);
  };

  const handleRestoreVersion = async (versionId: string) => {
    try {
      await project.restoreVersion(versionId);
      setTab("preview");
      setPreviewError(null);
    } catch {
      // useProject 已记录错误。
    }
  };

  const handleRename = async (projectId: string) => {
    const current = project.projects.find((item) => item.id === projectId);
    const name = window.prompt(
      messages.dialogs.renameTitle,
      current?.name ?? ""
    );

    if (!name?.trim()) {
      return;
    }

    try {
      await project.renameProject(projectId, name.trim());
    } catch {
      // useProject 已记录错误。
    }
  };

  const handleDelete = async (projectId: string) => {
    if (!window.confirm(messages.dialogs.deleteConfirm)) {
      return;
    }

    try {
      run.stop();
      cancelPendingSubmit();
      await project.deleteProject(projectId);
      run.reset();
    } catch {
      // useProject 已记录错误。
    }
  };

  const handleRefresh = () => {
    setPreviewKey((value) => value + 1);
    setPreviewError(null);
  };

  const handleCopyError = () => {
    if (previewError) {
      void navigator.clipboard.writeText(previewError);
    }
  };

  const sidebar = (
    <ProjectSidebar
      projects={project.projects}
      selectedProjectId={project.selectedProjectId}
      loading={project.loading}
      collapsed={sidebarCollapsed}
      onToggleCollapsed={toggleSidebar}
      onSelect={handleSelectProject}
      onCreate={handleNewProject}
      onRename={(projectId) => void handleRename(projectId)}
      onDelete={(projectId) => void handleDelete(projectId)}
    />
  );

  const chat = (
    <ChatPanel
      project={project.detail}
      loading={project.loading}
      detailLoading={project.detailLoading}
      projectName={selectedProjectName}
      selectedVersionId={project.selectedVersionId}
      livePrompt={livePrompt}
      liveEvents={liveEvents}
      streaming={liveStreaming}
      isRunning={isBusy}
      error={run.error ?? project.error}
      focusSignal={composerFocus}
      onSubmit={(prompt) => void handleSubmit(prompt)}
      onStop={handleStop}
      onSelectVersion={handleSelectVersion}
      onContinueVersion={handleContinueVersion}
      onRestoreVersion={(versionId) => void handleRestoreVersion(versionId)}
    />
  );

  const workspace = (
    <div className="flex min-h-0 flex-col bg-graphite-950">
      <div className="flex items-center gap-3 border-b border-graphite-800 px-4 py-2">
        <Tabs
          items={[
            { id: "preview", label: messages.workspace.preview },
            { id: "source", label: messages.workspace.source },
          ]}
          value={tab}
          onChange={(value) => setTab(value)}
          ariaLabel={messages.workspace.viewAria}
        />
        <VersionSelect
          versions={project.detail?.versions ?? []}
          value={project.selectedVersionId}
          onChange={(value) => {
            if (value) {
              handleSelectVersion(value);
            }
          }}
        />
        <div className="ml-auto flex items-center gap-1">
          <div className="flex rounded-md border border-graphite-700 bg-graphite-900 p-0.5">
            <IconButton
              label={messages.workspace.desktopWidth}
              className={
                device === "desktop"
                  ? "bg-graphite-800 text-cream-100"
                  : ""
              }
              onClick={() => setDevice("desktop")}
            >
              <Monitor size={14} />
            </IconButton>
            <IconButton
              label={messages.workspace.tabletWidth}
              className={
                device === "tablet" ? "bg-graphite-800 text-cream-100" : ""
              }
              onClick={() => setDevice("tablet")}
            >
              <Tablet size={14} />
            </IconButton>
            <IconButton
              label={messages.workspace.mobileWidth}
              className={
                device === "mobile" ? "bg-graphite-800 text-cream-100" : ""
              }
              onClick={() => setDevice("mobile")}
            >
              <Smartphone size={14} />
            </IconButton>
          </div>
          <IconButton
            label={messages.workspace.refreshPreview}
            onClick={handleRefresh}
          >
            <RefreshCw size={14} />
          </IconButton>
          <IconButton
            label={messages.workspace.copyError}
            onClick={handleCopyError}
            disabled={!previewError}
          >
            <Copy size={14} />
          </IconButton>
          <LocaleToggle />
          <ThemeToggle />
        </div>
      </div>
      <div className="min-h-0 flex-1">
        {project.detailLoading ? (
          <div
            role="status"
            className="flex h-full flex-col items-center justify-center gap-2 bg-graphite-950 text-graphite-300"
          >
            <Loader2 size={22} className="animate-spin text-ember-500" />
            <p className="text-xs">{messages.common.loadingContent}</p>
          </div>
        ) : tab === "preview" ? (
          <PreviewPane
            files={files}
            device={device}
            refreshKey={previewKey}
            running={isBusy}
            stage={liveStage}
            onErrorChange={setPreviewError}
          />
        ) : (
          <SourcePane
            files={files}
            selectedFile={sourceFile}
            onSelectFile={setSourceFile}
          />
        )}
      </div>
    </div>
  );

  return (
    <AppShell
      sidebar={sidebar}
      chat={chat}
      workspace={workspace}
      sidebarCollapsed={sidebarCollapsed}
    />
  );
}







