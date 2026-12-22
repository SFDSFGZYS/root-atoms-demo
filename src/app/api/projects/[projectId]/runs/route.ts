import { NextResponse } from "next/server";
import { CreateRunRequestSchema } from "@/lib/contracts/api";
import {
  assertGlobalQuota,
  consumeVisitorQuota,
  getGlobalDailyLimit,
  getVisitorDailyLimit,
} from "@/server/security/rate-limit";
import { ensureVisitorId } from "@/server/security/visitor-session";
import {
  createRun,
  loadAgentContext,
  streamRun,
} from "@/server/services/run-service";
import { errorResponse, parseJsonBody } from "@/app/api/_lib/http";

export const maxDuration = 120;

type RunRouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function POST(
  request: Request,
  { params }: RunRouteContext
) {
  try {
    const visitorId = await ensureVisitorId();
    const { projectId } = await params;
    const input = await parseJsonBody(request, CreateRunRequestSchema);

    // loadAgentContext 同时校验项目归属和基准版本，后续不再重复查询。
    const ctx = await loadAgentContext({
      visitorId,
      projectId,
      prompt: input.prompt,
      baseVersionId: input.baseVersionId,
    });

    await assertGlobalQuota(getGlobalDailyLimit());
    await consumeVisitorQuota(visitorId, getVisitorDailyLimit());

    const run = await createRun({
      projectId,
      prompt: input.prompt,
      baseVersionId: input.baseVersionId,
    });
    const stream = streamRun(run, ctx, request.signal);

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
