import type { ReactNode } from "react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { agentLabel } from "@/lib/client/format";

export function AgentMessage({
  agent,
  content,
  streaming = false,
  children,
}: {
  agent: string;
  content: string;
  streaming?: boolean;
  children?: ReactNode;
}) {
  const { locale, messages } = usePreferences();
  const label = agentLabel(agent, locale);

  return (
    <div className="flex gap-2">
      <div
        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-graphite-800 text-[10px] font-semibold text-ember-500"
        title={label}
      >
        {label.slice(0, 2)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <p className="text-xs font-medium text-cream-100">
            {label}
          </p>
          {streaming ? (
            <span className="flex items-center gap-1 text-[11px] text-ember-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember-500" />
              {messages.chat.streaming}
            </span>
          ) : null}
        </div>
        <div className="border-l-2 border-graphite-700 pl-3 text-sm leading-6 text-graphite-300">
          <p className="whitespace-pre-wrap break-words">{content}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
