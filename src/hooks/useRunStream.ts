"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import { ApiError } from "@/lib/client/api";
import { readNdjsonStream } from "@/lib/client/ndjson";
import {
  applyRunStreamEvent,
  createRunStreamState,
} from "@/lib/client/run-stream";
import { localizeError } from "@/lib/i18n/error-message";

interface SubmitRunInput {
  projectId: string;
  prompt: string;
  baseVersionId: string | null;
  onSettled?: () => void | Promise<void>;
}

export function useRunStream() {
  const { messages } = usePreferences();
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
          error?: { code?: string; message?: string };
        } | null;
        throw new ApiError(
          body?.error?.message ??
            messages.errors.requestFailed(response.status),
          body?.error?.code,
          response.status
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
        setError(messages.errors.runStopped);
      } else {
        setError(localizeError(runError, messages));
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
  }, [messages]);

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
