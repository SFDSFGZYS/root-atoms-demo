import type { ZodType } from "zod";
import type { GeneratedFiles, VersionSummary } from "@/lib/contracts/version";
import type { ChatJsonInput } from "@/server/llm/deepseek";

export type ChatJsonFn = <T>(
  input: ChatJsonInput,
  schema: ZodType<T>
) => Promise<T>;

export interface AgentContext {
  projectName: string;
  userMessage: string;
  baseVersion: VersionSummary | null;
  baseFiles: GeneratedFiles | null;
}
