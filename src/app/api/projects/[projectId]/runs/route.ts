import { NextResponse } from "next/server";
import { CreateRunRequestSchema } from "@/lib/contracts/api";
import {
  assertGlobalQuota,
  consumeVisitorQuota,
  getGlobalDailyLimit,
  getVisitorDailyLimit,
} from "@/server/security/rate-limit";
import { ensureVisitorId } from "@/server/security/visitor-session";
import { projectService } from "@/server/services/project-service";
import {
  createRun,
  loadAgentContext,
  streamRun,
} from "@/server/services/run-service";
import { errorResponse, parseJsonBody } from "@/app/api/_lib/http";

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

    await projectService.assertProjectAccess(visitorId, projectId);
    await assertGlobalQuota(getGlobalDailyLimit());
    await consumeVisitorQuota(visitorId, getVisitorDailyLimit());

    const run = await createRun({
      visitorId,
      projectId,
      prompt: input.prompt,
      baseVersionId: input.baseVersionId,
    });
    const ctx = await loadAgentContext({
      visitorId,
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
