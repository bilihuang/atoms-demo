import { isUuid } from "@/lib/workspace";
import { errorToResponse, AppError } from "@/lib/server/errors";
import { publishProject } from "@/lib/server/publications";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) throw new AppError(404, "project-not-found", "项目不存在。");
    const workspaceId = await requireWorkspaceId();
    const publication = await publishProject({ workspaceId, projectId: id });
    return Response.json({ publication }, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
