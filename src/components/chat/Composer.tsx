"use client";

import { useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import { Send, Square } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  isRunning,
  disabled = false,
  placeholder = "描述你想构建的系统",
  focusSignal = 0,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  isRunning: boolean;
  disabled?: boolean;
  placeholder?: string;
  focusSignal?: number;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const canSubmit = !disabled && !isRunning && value.trim().length > 0;

  useEffect(() => {
    if (focusSignal > 0) {
      textareaRef.current?.focus();
    }
  }, [focusSignal]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();

      if (canSubmit) {
        onSubmit();
      }
    }
  };

  return (
    <div className="rounded-md border border-graphite-700 bg-graphite-900 p-2 transition-colors focus-within:border-ember-500/60">
      <textarea
        ref={textareaRef}
        aria-label="需求描述"
        rows={3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full resize-none bg-transparent px-2 py-1 text-sm leading-6 text-cream-100 placeholder:text-graphite-600 focus:outline-none disabled:cursor-not-allowed"
      />
      <div className="flex min-w-0 items-center justify-between gap-2 px-1">
        <span
          className="min-w-0 flex-1 truncate text-[11px] text-graphite-300"
          title="Enter 提交 · Shift+Enter 换行"
        >
          Enter 提交 · Shift+Enter 换行
        </span>
        <div className="flex shrink-0 items-center gap-2">
          {isRunning ? (
            <Button
              variant="secondary"
              aria-label="停止生成"
              title="停止生成"
              className="h-9 w-9 px-0 py-0"
              onClick={onStop}
            >
              <Square size={18} />
            </Button>
          ) : null}
          <Button
            variant="primary"
            aria-label="提交需求"
            title="提交需求"
            className="h-9 w-9 px-0 py-0"
            disabled={!canSubmit}
            onClick={onSubmit}
          >
            <Send size={18} />
          </Button>
        </div>
      </div>
    </div>
  );
}
