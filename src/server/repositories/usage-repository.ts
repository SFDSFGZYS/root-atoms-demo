import { AppError } from "@/lib/contracts/errors";
import { getSupabaseAdmin } from "@/server/db/client";
import { countToday } from "@/server/repositories/run-repository";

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
  return countToday();
}
