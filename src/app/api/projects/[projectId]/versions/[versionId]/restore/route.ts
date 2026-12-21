import { NextResponse } from "next/server";
import { ensureVisitorId } from "@/server/security/visitor-session";
import { restoreVersion } from "@/server/services/run-service";
import { errorResponse } from "@/app/api/_lib/http";

type RestoreRouteContext = {
  params: Promise<{ projectId: string; versionId: string }>;
};

export async function POST(
  _request: Request,
  { params }: RestoreRouteContext
) {
  try {
    const visitorId = await ensureVisitorId();
    const { projectId, versionId } = await params;
    const version = await restoreVersion({
      visitorId,
      projectId,
      versionId,
    });

    return NextResponse.json({ version }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
