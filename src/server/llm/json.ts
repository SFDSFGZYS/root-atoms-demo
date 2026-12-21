import { AppError } from "@/lib/contracts/errors";

export function parseJsonText(text: string): unknown {
  const trimmed = text.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  try {
    return JSON.parse(unfenced);
  } catch {
    throw new AppError("INVALID_MODEL_OUTPUT", "模型没有返回合法 JSON", 502);
  }
}
