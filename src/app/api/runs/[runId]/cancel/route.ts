import { isUuid } from "@/lib/workspace";
import { errorToResponse, AppError } from "@/lib/server/errors";
import { cancelRun } from "@/lib/server/runs";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function POST(
  _request: Request,
  context: { params: Promise<{ runId: string }> },
): Promise<Response> {
  try {
    const { runId } = await context.params;
    if (!isUuid(runId)) throw new AppError(404, "run-not-found", "生成任务不存在。");
    const workspaceId = await requireWorkspaceId();
    await cancelRun({ workspaceId, runId });
    return Response.json({ ok: true });
  } catch (error) {
    return errorToResponse(error);
  }
}
