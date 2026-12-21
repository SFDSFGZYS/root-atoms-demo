import { AppError } from "@/lib/contracts/errors";

export interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function requireLlmConfig(): LlmConfig {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  const baseUrl = process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com";
  const model = process.env.DEEPSEEK_MODEL ?? "deepseek-flash";

  if (!apiKey) {
    throw new AppError("INTERNAL_ERROR", "缺少 DEEPSEEK_API_KEY", 500);
  }

  return {
    apiKey,
    baseUrl: baseUrl.replace(/\/+$/, ""),
    model,
  };
}
