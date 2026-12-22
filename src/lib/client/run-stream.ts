import type { RunStreamEvent } from "@/lib/contracts/events";

export interface RunStreamState {
  events: RunStreamEvent[];
  streaming: Record<string, string>;
}

export function createRunStreamState(): RunStreamState {
  return { events: [], streaming: {} };
}

function appendEvent(
  state: RunStreamState,
  event: RunStreamEvent
): RunStreamState {
  return { ...state, events: [...state.events, event] };
}

function clearStreamingAgent(
  streaming: Record<string, string>,
  agent: string
): Record<string, string> {
  if (!(agent in streaming)) {
    return streaming;
  }

  const next = { ...streaming };
  delete next[agent];
  return next;
}

export function applyRunStreamEvent(
  state: RunStreamState,
  event: RunStreamEvent
): RunStreamState {
  switch (event.type) {
    case "delta":
      if (event.reset) {
        const streaming = clearStreamingAgent(state.streaming, event.agent);

        return event.content
          ? {
              ...state,
              streaming: {
                ...streaming,
                [event.agent]: event.content,
              },
            }
          : { ...state, streaming };
      }

      return {
        ...state,
        streaming: {
          ...state.streaming,
          [event.agent]: (state.streaming[event.agent] ?? "") + event.content,
        },
      };

    case "stage":
      return {
        ...appendEvent(state, event),
        streaming:
          event.status === "started"
            ? clearStreamingAgent(state.streaming, event.agent)
            : state.streaming,
      };

    case "message":
      return {
        ...appendEvent(state, event),
        streaming: clearStreamingAgent(state.streaming, event.agent),
      };

    case "run":
      return event.status === "running"
        ? appendEvent(state, event)
        : { ...appendEvent(state, event), streaming: {} };

    case "error":
      return { ...appendEvent(state, event), streaming: {} };

    case "activity":
    case "version":
      return appendEvent(state, event);
  }
}
