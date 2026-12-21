import { AppError } from "@/lib/contracts/errors";
import { getSupabaseAdmin } from "@/server/db/client";

export async function consumeVisitorQuota(
  visitorId: string,
  limit: number
): Promise<number> {
  const client = getSupabaseAdmin();
  const { data, error } = await client.rpc("consume_quota", {
    p_visitor_id: visitorId,
    p_limit: limit,
  });

  if (error) {
    throw new AppError("INTERNAL_ERROR", "无法扣减生成额度", 500);
  }

  if (typeof data !== "number") {
    throw new AppError("INTERNAL_ERROR", "额度接口返回异常", 500);
  }

  return data;
}

export async function countTodayRuns(): Promise<number> {
  const client = getSupabaseAdmin();
  const startOfUtcDay = new Date();
  startOfUtcDay.setUTCHours(0, 0, 0, 0);

  const { count, error } = await client
    .from("runs")
    .select("id", { count: "exact", head: true })
    .gte("created_at", startOfUtcDay.toISOString());

  if (error) {
    throw new AppError("INTERNAL_ERROR", "无法读取全站生成次数", 500);
  }

  return count ?? 0;
}
