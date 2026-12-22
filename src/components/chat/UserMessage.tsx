"use client";

import { usePreferences } from "@/components/providers/PreferencesProvider";

export function UserMessage({ content }: { content: string }) {
  const { messages } = usePreferences();

  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-md border border-ember-500/30 bg-ember-500/10 px-3 py-2">
        <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-ember-500">
          {messages.common.you}
        </p>
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-cream-100">
          {content}
        </p>
      </div>
    </div>
  );
}
