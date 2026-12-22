import { AppError } from "@/lib/contracts/errors";

export function parseJsonText(text: string): unknown {
  const trimmed = text.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  try {
    return JSON.parse(unfenced);
  } catch {
    // 兼容模型在 JSON 前后附加说明文字的情况。
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");

    if (start !== -1 && end > start) {
      try {
        return JSON.parse(unfenced.slice(start, end + 1));
      } catch {
        // 继续抛出统一错误。
      }
    }
    throw new AppError("INVALID_MODEL_OUTPUT", "模型没有返回合法 JSON", 502);
  }
}






