import { isUuid } from "@/lib/workspace";
import { AppError, errorToResponse } from "@/lib/server/errors";
import { restoreVersion } from "@/lib/server/versions";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string; versionId: string }> },
): Promise<Response> {
  try {
    const { id, versionId } = await context.params;
    if (!isUuid(id)) throw new AppError(404, "project-not-found", "项目不存在。");
    if (!isUuid(versionId)) throw new AppError(404, "version-not-found", "版本不存在。");
    const workspaceId = await requireWorkspaceId();
    const result = await restoreVersion({ workspaceId, projectId: id, versionId });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
