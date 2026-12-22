"use client";

import { usePreferences } from "@/components/providers/PreferencesProvider";
import type { Version } from "@/lib/contracts/version";

export function VersionSelect({
  versions,
  value,
  onChange,
}: {
  versions: Version[];
  value: string | null;
  onChange: (versionId: string | null) => void;
}) {
  const { messages } = usePreferences();

  return (
    <label className="flex items-center gap-2 text-xs text-graphite-300">
      <span>{messages.versions.label}</span>
      <select
        aria-label={messages.versions.choose}
        value={value ?? ""}
        disabled={versions.length === 0}
        onChange={(event) => onChange(event.target.value || null)}
        className="max-w-[220px] rounded-md border border-graphite-700 bg-graphite-900 px-2 py-1 text-xs text-cream-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="">{messages.versions.choose}</option>
        {versions.map((version) => (
          <option key={version.id} value={version.id}>
            {messages.versions.option(version.number, version.title)}
          </option>
        ))}
      </select>
    </label>
  );
}
