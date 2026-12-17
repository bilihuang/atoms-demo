import { isUuid } from "@/lib/workspace";
import { errorToResponse, AppError } from "@/lib/server/errors";
import { getProjectState } from "@/lib/server/projects";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) throw new AppError(404, "project-not-found", "项目不存在。");
    const workspaceId = await requireWorkspaceId();
    const state = await getProjectState(id, workspaceId);
    if (!state) throw new AppError(404, "project-not-found", "项目不存在或已被删除。");
    return Response.json(state);
  } catch (error) {
    return errorToResponse(error);
  }
}
