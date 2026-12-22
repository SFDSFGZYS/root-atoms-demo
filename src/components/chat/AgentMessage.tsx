import type { ReactNode } from "react";
import { agentLabel } from "@/lib/client/format";

export function AgentMessage({
  agent,
  content,
  children,
}: {
  agent: string;
  content: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex gap-2">
      <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-graphite-800 text-[10px] font-semibold text-ember-500">
        {agentLabel(agent).slice(0, 2)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="mb-1 text-xs font-medium text-cream-100">
          {agentLabel(agent)}
        </p>
        <div className="border-l-2 border-graphite-700 pl-3 text-sm leading-6 text-graphite-300">
          <p className="whitespace-pre-wrap break-words">{content}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
