import { isUuid } from "@/lib/workspace";
import { AppError, errorToResponse } from "@/lib/server/errors";
import { getVersionForWorkspace } from "@/lib/server/versions";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; versionId: string }> },
): Promise<Response> {
  try {
    const { id, versionId } = await context.params;
    if (!isUuid(id)) throw new AppError(404, "project-not-found", "项目不存在。");
    if (!isUuid(versionId)) throw new AppError(404, "version-not-found", "版本不存在。");
    const workspaceId = await requireWorkspaceId();
    const version = await getVersionForWorkspace({ workspaceId, projectId: id, versionId });
    return Response.json({ version });
  } catch (error) {
    return errorToResponse(error);
  }
}
