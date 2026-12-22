"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Loader2 } from "lucide-react";
import type { RunStatus } from "@/lib/contracts/run";
import { agentLabel, statusLabel } from "@/lib/client/format";

export interface ActivityEntry {
  agent: string;
  type: string;
  title: string;
  detail?: Record<string, unknown>;
}

const statusClasses: Record<RunStatus, string> = {
  running: "text-ember-400",
  completed: "text-mint-400",
  failed: "text-danger",
  interrupted: "text-graphite-300",
};

export function ActivityCard({
  title,
  agent,
  status,
  events,
  error,
}: {
  title: string;
  agent: string;
  status: RunStatus;
  events: ActivityEntry[];
  error?: string | null;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="rounded-md border border-graphite-800 bg-graphite-900/60">
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? "收起活动" : "展开活动"}
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left transition-colors hover:bg-graphite-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember-500"
      >
        {expanded ? (
          <ChevronDown size={14} className="text-graphite-300" />
        ) : (
          <ChevronRight size={14} className="text-graphite-300" />
        )}
        <span
          className="min-w-0 flex-1 truncate text-xs font-medium text-cream-100"
          title={title}
        >
          {title}
        </span>
        <span className="text-[11px] text-graphite-300">
          {agentLabel(agent)}
        </span>
        <span
          className={`flex items-center gap-1 text-[11px] ${statusClasses[status]}`}
        >
          {status === "running" ? (
            <Loader2 size={11} className="animate-spin" />
          ) : null}
          {statusLabel(status)}
        </span>
      </button>

      {error ? (
        <p className="px-3 pb-2 text-xs leading-5 text-danger">{error}</p>
      ) : null}

      {events.length === 0 ? (
        <p className="px-3 pb-2 text-xs text-graphite-300">暂无活动记录</p>
      ) : null}

      {expanded && events.length > 0 ? (
        <ul className="space-y-1.5 border-t border-graphite-800 px-3 py-2">
          {events.map((event, index) => (
            <li key={`${event.type}-${index}`} className="text-xs">
              <span className="text-graphite-300">
                {agentLabel(event.agent)}
              </span>
              <span className="text-graphite-600"> · </span>
              <span className="text-cream-100">{event.title}</span>
              {event.detail && Object.keys(event.detail).length > 0 ? (
                <pre className="mt-1 overflow-x-auto rounded bg-graphite-950 p-2 text-[11px] leading-4 text-graphite-300">
                  {JSON.stringify(event.detail, null, 2)}
                </pre>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

