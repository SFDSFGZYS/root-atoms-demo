import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { AppError } from "@/lib/contracts/errors";

const MAX_JSON_BODY_BYTES = 64 * 1024;

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status }
    );
  }

  console.error("未处理错误", error);

  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "服务器开小差了" } },
    { status: 500 }
  );
}

export async function parseJsonBody<T>(
  request: Request,
  schema: ZodType<T>
): Promise<T> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");

  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    throw new AppError("INVALID_REQUEST", "请求体过大", 400);
  }

  let text: string;

  try {
    text = await request.text();
  } catch {
    throw new AppError("INVALID_REQUEST", "无法读取请求体", 400);
  }

  if (new TextEncoder().encode(text).byteLength > MAX_JSON_BODY_BYTES) {
    throw new AppError("INVALID_REQUEST", "请求体过大", 400);
  }

  let json: unknown;

  try {
    json = JSON.parse(text);
  } catch {
    throw new AppError("INVALID_REQUEST", "请求体不是合法 JSON", 400);
  }

  const result = schema.safeParse(json);

  if (!result.success) {
    throw new AppError("INVALID_REQUEST", "请求参数不合法", 400);
  }

  return result.data;
}

