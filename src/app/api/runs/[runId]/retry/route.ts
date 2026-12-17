import { getConfig } from "@/lib/env";
import { isUuid } from "@/lib/workspace";
import { errorToResponse, AppError } from "@/lib/server/errors";
import { retryRun } from "@/lib/server/runs";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function POST(
  _request: Request,
  context: { params: Promise<{ runId: string }> },
): Promise<Response> {
  try {
    const { runId } = await context.params;
    if (!isUuid(runId)) throw new AppError(404, "run-not-found", "生成任务不存在。");
    const workspaceId = await requireWorkspaceId();
    const config = getConfig();
    const result = await retryRun({ workspaceId, runId, config });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
