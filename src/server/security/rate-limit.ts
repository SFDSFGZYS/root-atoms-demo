import { AppError } from "@/lib/contracts/errors";
import {
  consumeVisitorQuota as consumeQuota,
  countTodayRuns,
} from "@/server/repositories/usage-repository";

function readLimit(name: string, fallback: number): number {
  const raw = process.env[name];

  if (!raw) {
    return fallback;
  }

  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function getVisitorDailyLimit(): number {
  return readLimit("VISITOR_DAILY_LIMIT", 20);
}

export function getGlobalDailyLimit(): number {
  return readLimit("GLOBAL_DAILY_LIMIT", 200);
}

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
