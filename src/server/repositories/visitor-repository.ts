import { AppError } from "@/lib/contracts/errors";
import { getSupabaseAdmin } from "@/server/db/client";

export async function upsertVisitor(tokenHash: string): Promise<string> {
  const client = getSupabaseAdmin();
  const { data, error } = await client
    .from("visitors")
    .upsert({ token_hash: tokenHash }, { onConflict: "token_hash" })
    .select("id")
    .single();

  if (error || !data) {
    throw new AppError("INTERNAL_ERROR", "无法创建访客会话", 500);
  }

  return data.id;
}
