import { chatJson } from "@/server/llm/deepseek";
import type { ChatJsonFn, AgentContext } from "./context";
import { REVIEWER_SYSTEM_PROMPT, buildReviewerUserPrompt } from "./prompts";
import {
  ReviewerOutputSchema,
  type ArchitectOutput,
  type EngineerOutput,
  type LeadOutput,
  type ReviewerOutput,
} from "./schemas";

export async function runReviewer(
  ctx: AgentContext,
  brief: LeadOutput,
  plan: ArchitectOutput,
  output: EngineerOutput,
  chat: ChatJsonFn = chatJson,
  onDelta?: (delta: string) => void,
  onReset?: () => void,
  signal?: AbortSignal
): Promise<ReviewerOutput> {
  return chat(
    {
      system: REVIEWER_SYSTEM_PROMPT,
      user: buildReviewerUserPrompt(ctx, brief, plan, output),
      maxTokens: 1200,
      stage: "reviewer",
      streamField: "summary",
      onDelta,
      onReset,
      signal,
    },
    ReviewerOutputSchema
  );
}
