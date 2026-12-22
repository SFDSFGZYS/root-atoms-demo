import { chatJson } from "@/server/llm/deepseek";
import type { ChatJsonFn, AgentContext } from "./context";
import { LEAD_SYSTEM_PROMPT, buildLeadUserPrompt } from "./prompts";
import { LeadOutputSchema, type LeadOutput } from "./schemas";

export async function runLead(
  ctx: AgentContext,
  chat: ChatJsonFn = chatJson,
  onDelta?: (delta: string) => void,
  onReset?: () => void,
  signal?: AbortSignal
): Promise<LeadOutput> {
  return chat(
    {
      system: LEAD_SYSTEM_PROMPT,
      user: buildLeadUserPrompt(ctx),
      maxTokens: 1200,
      stage: "lead",
      streamField: "brief",
      onDelta,
      onReset,
      signal,
    },
    LeadOutputSchema
  );
}
