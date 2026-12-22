"use client";

import { Eye, GitBranch, RotateCcw } from "lucide-react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import type { Version } from "@/lib/contracts/version";
import { formatDateTime } from "@/lib/client/format";
import { Button } from "@/components/ui/Button";

export function VersionCard({
  version,
  onSelect,
  onContinue,
  onRestore,
}: {
  version: Version;
  onSelect: (versionId: string) => void;
  onContinue: (versionId: string) => void;
  onRestore?: (versionId: string) => void;
}) {
  const { locale, messages } = usePreferences();

  return (
    <article className="rounded-md border border-mint-400/30 bg-mint-400/5 p-3">
      <p className="text-xs font-semibold text-mint-400">
        {messages.versions.badge(version.number)}
      </p>
      <h3
        className="mt-0.5 truncate text-sm font-medium text-cream-100"
        title={version.title}
      >
        {version.title}
      </h3>
      <p
        className="mt-1 line-clamp-2 text-xs leading-5 text-graphite-300"
        title={version.summary}
      >
        {version.summary}
      </p>
      <p className="mt-2 text-[11px] text-graphite-300">
        {formatDateTime(version.createdAt, locale)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          className="px-2 py-1 text-xs"
          onClick={() => onSelect(version.id)}
        >
          <Eye size={13} />
          {messages.versions.preview}
        </Button>
        <Button
          variant="secondary"
          className="px-2 py-1 text-xs"
          onClick={() => onContinue(version.id)}
        >
          <GitBranch size={13} />
          {messages.versions.continue}
        </Button>
        {onRestore ? (
          <Button
            variant="ghost"
            className="px-2 py-1 text-xs"
            onClick={() => onRestore(version.id)}
          >
            <RotateCcw size={13} />
            {messages.versions.restore}
          </Button>
        ) : null}
      </div>
    </article>
  );
}
