import { NextResponse } from "next/server";
import { CreateProjectRequestSchema } from "@/lib/contracts/api";
import { ensureVisitorId } from "@/server/security/visitor-session";
import { projectService } from "@/server/services/project-service";
import { errorResponse, parseJsonBody } from "../_lib/http";

export async function GET() {
  try {
    const visitorId = await ensureVisitorId();
    const projects = await projectService.listProjects(visitorId);

    return NextResponse.json({ projects });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const visitorId = await ensureVisitorId();
    const input = await parseJsonBody(request, CreateProjectRequestSchema);
    const project = await projectService.createProject(visitorId, input);

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
