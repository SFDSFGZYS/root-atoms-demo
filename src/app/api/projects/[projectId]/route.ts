import { NextResponse } from "next/server";
import { RenameProjectRequestSchema } from "@/lib/contracts/api";
import { ensureVisitorId } from "@/server/security/visitor-session";
import { projectService } from "@/server/services/project-service";
import { errorResponse, parseJsonBody } from "../../_lib/http";

type ProjectRouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(
  _request: Request,
  { params }: ProjectRouteContext
) {
  try {
    const visitorId = await ensureVisitorId();
    const { projectId } = await params;
    await projectService.markInterruptedRuns(projectId);
    const detail = await projectService.getProject(visitorId, projectId);

    return NextResponse.json(detail);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: ProjectRouteContext
) {
  try {
    const visitorId = await ensureVisitorId();
    const { projectId } = await params;
    const input = await parseJsonBody(request, RenameProjectRequestSchema);
    const project = await projectService.renameProject(
      visitorId,
      projectId,
      input.name
    );

    return NextResponse.json({ project });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: ProjectRouteContext
) {
  try {
    const visitorId = await ensureVisitorId();
    const { projectId } = await params;
    await projectService.deleteProject(visitorId, projectId);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}

