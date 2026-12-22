import { chatJson } from "@/server/llm/deepseek";
import type { ChatJsonFn, AgentContext } from "./context";
import { ARCHITECT_SYSTEM_PROMPT, buildArchitectUserPrompt } from "./prompts";
import {
  ArchitectOutputSchema,
  type ArchitectOutput,
  type LeadOutput,
} from "./schemas";

export async function runArchitect(
  ctx: AgentContext,
  brief: LeadOutput,
  chat: ChatJsonFn = chatJson,
  onDelta?: (delta: string) => void,
  onReset?: () => void,
  signal?: AbortSignal
): Promise<ArchitectOutput> {
  return chat(
    {
      system: ARCHITECT_SYSTEM_PROMPT,
      user: buildArchitectUserPrompt(ctx, brief),
      maxTokens: 1600,
      stage: "architect",
      streamField: "approach",
      onDelta,
      onReset,
      signal,
    },
    ArchitectOutputSchema
  );
}
