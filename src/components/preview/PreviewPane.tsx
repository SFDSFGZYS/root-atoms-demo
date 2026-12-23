"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Box, TriangleAlert } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import type { GeneratedFiles } from "@/lib/contracts/version";
import { PREVIEW_SANDBOX } from "@/lib/contracts/preview";
import { assembleClientPreview } from "@/lib/client/preview";

export type DeviceWidth = "desktop" | "tablet" | "mobile";

const deviceWidths: Record<DeviceWidth, string> = {
  desktop: "100%",
  tablet: "820px",
  mobile: "390px",
};

export function PreviewPane({
  files,
  device,
  refreshKey,
  running,
  stage,
  onErrorChange,
}: {
  files: GeneratedFiles | null;
  device: DeviceWidth;
  refreshKey: number;
  running: boolean;
  stage: string | null;
  onErrorChange: (error: string | null) => void;
}) {
  const { messages } = usePreferences();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [runtimeErrorState, setRuntimeErrorState] = useState<{
    previewIdentity: { files: GeneratedFiles | null; refreshKey: number };
    message: string;
  } | null>(null);

  const previewDocument = useMemo(
    () => (files ? assembleClientPreview(files) : ""),
    [files]
  );
  const previewIdentity = useMemo(
    () => ({ files, refreshKey }),
    [files, refreshKey]
  );
  const runtimeError =
    runtimeErrorState?.previewIdentity === previewIdentity
      ? runtimeErrorState.message
      : null;

  useEffect(() => {
    onErrorChange(null);
  }, [previewIdentity, onErrorChange]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) {
        return;
      }

      if (
        event.data?.source === "mica-preview" &&
        event.data?.type === "runtime-error"
      ) {
        const message = String(
          event.data.message ?? messages.preview.unknownError
        );
        setRuntimeErrorState({ previewIdentity, message });
        onErrorChange(message);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [messages, onErrorChange, previewIdentity]);

  if (!files) {
    return (
      <div className="flex h-full items-center justify-center bg-canvas p-8">
        <div className="max-w-sm text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-graphite-700 bg-graphite-900 text-ember-500">
            <Box size={22} />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-[#232629]">
            {running
              ? messages.preview.generating
              : messages.preview.noVersion}
          </h2>
          <p className="mt-2 text-xs leading-5 text-[#4a4f54]">
            {running && stage
              ? messages.preview.currentStage(stage)
              : messages.preview.emptyDescription}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      {runtimeError ? (
        <div className="flex items-start gap-2 border-b border-danger/30 bg-danger/10 px-4 py-2 text-xs text-[#b42318]">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" />
          <p className="min-w-0 break-words">
            {messages.preview.runtimeError(runtimeError)}
          </p>
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <div
          className="mx-auto h-full min-h-[480px] overflow-hidden rounded-md border border-graphite-700 bg-white shadow-sm"
          style={{ width: deviceWidths[device], maxWidth: "100%" }}
        >
          <iframe
            ref={iframeRef}
            key={refreshKey}
            title={messages.preview.iframeTitle}
            sandbox={PREVIEW_SANDBOX}
            srcDoc={previewDocument}
            className="h-full w-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
}


