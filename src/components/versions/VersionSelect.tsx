"use client";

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
  return (
    <label className="flex items-center gap-2 text-xs text-graphite-300">
      <span>版本</span>
      <select
        aria-label="选择版本"
        value={value ?? ""}
        disabled={versions.length === 0}
        onChange={(event) => onChange(event.target.value || null)}
        className="max-w-[220px] rounded-md border border-graphite-700 bg-graphite-900 px-2 py-1 text-xs text-cream-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="">选择版本</option>
        {versions.map((version) => (
          <option key={version.id} value={version.id}>
            版本 {version.number} · {version.title}
          </option>
        ))}
      </select>
    </label>
  );
}
