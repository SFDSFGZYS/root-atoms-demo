"use client";

import { useMemo } from "react";
import { FileCode2 } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import type { GeneratedFiles } from "@/lib/contracts/version";

export function SourcePane({
  files,
  selectedFile,
  onSelectFile,
}: {
  files: GeneratedFiles | null;
  selectedFile: keyof GeneratedFiles;
  onSelectFile: (file: keyof GeneratedFiles) => void;
}) {
  const { messages } = usePreferences();
  const content = files?.[selectedFile] ?? "";
  const lines = useMemo(() => content.split("\n"), [content]);

  if (!files) {
    return (
      <div className="flex h-full items-center justify-center bg-graphite-950 p-8">
        <div className="max-w-sm text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md border border-graphite-700 bg-graphite-900 text-ember-500">
            <FileCode2 size={22} />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-cream-100">
            {messages.source.noSourceTitle}
          </h2>
          <p className="mt-2 text-xs leading-5 text-graphite-300">
            {messages.source.noSourceBody}
          </p>
        </div>
      </div>
    );
  }

  const fileOptions: Array<keyof GeneratedFiles> = [
    "index.html",
    "styles.css",
    "app.js",
  ];

  return (
    <div className="flex h-full min-h-0 bg-graphite-950">
      <div className="w-40 shrink-0 border-r border-graphite-800 p-2">
        <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-wider text-graphite-300">
          {messages.source.files}
        </p>
        <div className="space-y-0.5">
          {fileOptions.map((file) => (
            <button
              key={file}
              type="button"
              onClick={() => onSelectFile(file)}
              className={`w-full rounded px-2 py-1.5 text-left font-mono text-xs ${
                selectedFile === file
                  ? "bg-graphite-800 text-cream-100"
                  : "text-graphite-300 hover:bg-graphite-900 hover:text-cream-100"
              }`}
            >
              {file}
            </button>
          ))}
        </div>
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="border-b border-graphite-800 px-3 py-2">
          <p className="font-mono text-xs text-cream-100">{selectedFile}</p>
        </div>
        <div className="flex min-h-0 flex-1 overflow-auto">
          <ol className="sticky left-0 z-10 h-max shrink-0 select-none border-r border-graphite-800 bg-graphite-950 py-3 pl-3 pr-3 text-right font-mono text-[11px] leading-5 text-graphite-600">
            {lines.map((_, index) => (
              <li key={index}>{index + 1}</li>
            ))}
          </ol>
          <pre className="w-max shrink-0 py-3 pl-3 pr-4 font-mono text-[12px] leading-5 text-cream-100">
            <code>{content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
