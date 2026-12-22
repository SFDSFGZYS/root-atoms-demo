import type { ErrorCode } from "@/lib/contracts/errors";
import type { RunStatus } from "@/lib/contracts/run";

export type Locale = "zh-CN" | "en-US";

export interface AppMessages {
  common: {
    system: string;
    you: string;
    status: Record<RunStatus, string>;
    versionNumber(number: number): string;
    versionWithTitle(number: number, title: string): string;
    noVersion: string;
    loadingContent: string;
  };
  sidebar: {
    subtitle: string;
    newProject: string;
    projects: string;
    loading: string;
    empty: string;
    rename: string;
    delete: string;
    footer: string;
    collapse: string;
    expand: string;
  };
  chat: {
    startTitle: string;
    startDescription: string;
    noRunsTitle: string;
    noRunsDescription: string;
    newProjectTitle: string;
    noVersionSelected: string;
    currentVersion(number: number, title: string): string;
    runRecord: string;
    currentRun: string;
    promptLabel: string;
    placeholderCreate: string;
    placeholderModify: string;
    inputHint: string;
    submit: string;
    stop: string;
    streaming: string;
    expandActivity: string;
    collapseActivity: string;
    noActivity: string;
    versionSaved: string;
    runStatus(status: string): string;
    examples: {
      accounting: string;
      game: string;
    };
  };
  preview: {
    generating: string;
    noVersion: string;
    currentStage(stage: string): string;
    emptyDescription: string;
    runtimeError(message: string): string;
    unknownError: string;
    iframeTitle: string;
  };
  source: {
    noSourceTitle: string;
    noSourceBody: string;
    files: string;
    selectFile: string;
  };
  versions: {
    label: string;
    choose: string;
    option(number: number, title: string): string;
    badge(number: number): string;
    preview: string;
    continue: string;
    restore: string;
  };
  workspace: {
    preview: string;
    source: string;
    viewAria: string;
    desktopWidth: string;
    tabletWidth: string;
    mobileWidth: string;
    refreshPreview: string;
    copyError: string;
    switchToEnglish: string;
    switchToChinese: string;
    switchToLight: string;
    switchToDark: string;
  };
  dialogs: {
    renameTitle: string;
    deleteConfirm: string;
  };
  errors: {
    operationFailed: string;
    noProject: string;
    runStopped: string;
    runFailed: string;
    requestFailed(status: number): string;
    streamInvalidJson: string;
    streamUnavailable: string;
    streamEndedEarly: string;
    codes: Record<ErrorCode, string>;
  };
}
