"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Box, TriangleAlert } from "lucide-react";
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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  const previewDocument = useMemo(
    () => (files ? assembleClientPreview(files) : ""),
    [files]
  );


  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) {
        return;
      }

      if (
        event.data?.source === "mica-preview" &&
        event.data?.type === "runtime-error"
      ) {
        const message = String(event.data.message ?? "未知错误");
        setRuntimeError(message);
        onErrorChange(message);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onErrorChange]);

  if (!files) {
    return (
      <div className="flex h-full items-center justify-center bg-canvas p-8">
        <div className="max-w-sm text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-graphite-700 bg-graphite-900 text-ember-500">
            <Box size={22} />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-graphite-800">
            {running ? "正在生成预览…" : "尚未生成版本"}
          </h2>
          <p className="mt-2 text-xs leading-5 text-graphite-600">
            {running && stage
              ? `当前阶段：${stage}。完成后预览会自动加载。`
              : "在左侧描述需求并提交，Agent 完成构建后会在这里显示可交互预览。"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      {runtimeError ? (
        <div className="flex items-start gap-2 border-b border-danger/30 bg-danger/10 px-4 py-2 text-xs text-red-900">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" />
          <p className="min-w-0 break-words">预览运行错误：{runtimeError}</p>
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
            title="生成应用预览"
            sandbox={PREVIEW_SANDBOX}
            srcDoc={previewDocument}
            className="h-full w-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
}


