import { AppError } from "@/lib/contracts/errors";
import {
  consumeVisitorQuota as consumeQuota,
  countTodayRuns,
} from "@/server/repositories/usage-repository";

export async function consumeVisitorQuota(
  visitorId: string,
  limit: number
): Promise<number> {
  const remaining = await consumeQuota(visitorId, limit);

  if (remaining < 0) {
    throw new AppError("RATE_LIMITED", "今日生成次数已达上限", 429);
  }

  return remaining;
}

export async function assertGlobalQuota(limit: number): Promise<void> {
  const count = await countTodayRuns();

  if (count >= limit) {
    throw new AppError("RATE_LIMITED", "今日全站生成次数已达上限", 429);
  }
}
