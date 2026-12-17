import { getConfig } from "@/lib/env";
import { createPromptSchema } from "@/lib/validation";
import { isUuid } from "@/lib/workspace";
import { errorToResponse, AppError, parseWithSchema, readJsonBody } from "@/lib/server/errors";
import { createRunForProject } from "@/lib/server/runs";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  try {
    const { id } = await context.params;
    if (!isUuid(id)) throw new AppError(404, "project-not-found", "项目不存在。");
    const workspaceId = await requireWorkspaceId();
    const config = getConfig();
    const body = await readJsonBody(request);
    const { prompt } = parseWithSchema(body, createPromptSchema(config.limits.maxPromptChars));
    const result = await createRunForProject({ workspaceId, projectId: id, prompt, config });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
