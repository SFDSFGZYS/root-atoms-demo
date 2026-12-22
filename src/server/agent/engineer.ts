import { chatJson } from "@/server/llm/deepseek";
import type { ChatJsonFn, AgentContext } from "./context";
import { ENGINEER_SYSTEM_PROMPT, buildEngineerUserPrompt } from "./prompts";
import {
  EngineerOutputSchema,
  type ArchitectOutput,
  type EngineerOutput,
  type LeadOutput,
  type ReviewIssue,
} from "./schemas";

export async function runEngineer(
  ctx: AgentContext,
  brief: LeadOutput,
  plan: ArchitectOutput,
  repairIssues: ReviewIssue[] = [],
  chat: ChatJsonFn = chatJson,
  onDelta?: (delta: string) => void,
  onReset?: () => void,
  signal?: AbortSignal
): Promise<EngineerOutput> {
  return chat(
    {
      system: ENGINEER_SYSTEM_PROMPT,
      user: buildEngineerUserPrompt(ctx, brief, plan, repairIssues),
      maxTokens: 16_000,
      stage: "engineer",
      streamField: "changeSummary",
      onDelta,
      onReset,
      signal,
    },
    EngineerOutputSchema
  );
}
