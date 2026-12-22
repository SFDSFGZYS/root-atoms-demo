"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readNdjsonStream } from "@/lib/client/ndjson";
import {
  applyRunStreamEvent,
  createRunStreamState,
} from "@/lib/client/run-stream";

interface SubmitRunInput {
  projectId: string;
  prompt: string;
  baseVersionId: string | null;
  onSettled?: () => void | Promise<void>;
}

export function useRunStream() {
  const [state, setState] = useState(createRunStreamState);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentPrompt, setCurrentPrompt] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const runningRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const submit = useCallback(async (input: SubmitRunInput) => {
    if (runningRef.current) {
      return;
    }

    runningRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);
    setState(createRunStreamState());
    setError(null);
    setCurrentPrompt(input.prompt);

    try {
      const response = await fetch(`/api/projects/${input.projectId}/runs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          prompt: input.prompt,
          baseVersionId: input.baseVersionId,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          body?.error?.message ?? `运行请求失败（HTTP ${response.status}）`
        );
      }

      await readNdjsonStream(
        response,
        (event) => {
          if (mountedRef.current) {
            setState((current) => applyRunStreamEvent(current, event));
          }
        },
        { requireTerminalRun: true }
      );
    } catch (runError) {
      if (!mountedRef.current) {
        return;
      }

      if (runError instanceof DOMException && runError.name === "AbortError") {
        setError("运行已停止");
      } else {
        setError(
          runError instanceof Error ? runError.message : "运行失败，请重试"
        );
      }
    } finally {
      runningRef.current = false;

      if (mountedRef.current) {
        abortRef.current = null;
        setIsRunning(false);
      }

      try {
        await input.onSettled?.();
      } catch (callbackError) {
        console.error("运行结束后的刷新失败", callbackError);
      }
    }
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const reset = useCallback(() => {
    setState(createRunStreamState());
    setError(null);
    setCurrentPrompt(null);
  }, []);

  return {
    events: state.events,
    streaming: state.streaming,
    isRunning,
    error,
    currentPrompt,
    submit,
    stop,
    reset,
  };
}
