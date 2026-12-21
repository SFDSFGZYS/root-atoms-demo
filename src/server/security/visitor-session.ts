import { createHmac, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { AppError } from "@/lib/contracts/errors";
import { upsertVisitor } from "@/server/repositories/visitor-repository";

export const VISITOR_COOKIE_NAME = "mica_visitor";
const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function hashVisitorToken(token: string, secret: string): string {
  return createHmac("sha256", secret).update(token).digest("hex");
}

function requireSecret(): string {
  const secret = process.env.VISITOR_HASH_SECRET;

  if (!secret) {
    throw new AppError("INTERNAL_ERROR", "缺少 VISITOR_HASH_SECRET", 500);
  }

  return secret;
}

export async function ensureVisitorId(): Promise<string> {
  // 先校验密钥，避免在配置缺失时写入一个无法关联到访客的 Cookie。
  const secret = requireSecret();
  const store = await cookies();
  const existingToken = store.get(VISITOR_COOKIE_NAME)?.value;
  const token = existingToken || randomBytes(32).toString("base64url");

  if (!existingToken) {
    store.set(VISITOR_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: VISITOR_COOKIE_MAX_AGE,
    });
  }

  const tokenHash = hashVisitorToken(token, secret);
  return upsertVisitor(tokenHash);
}
