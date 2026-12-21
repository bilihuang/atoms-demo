import { getConfig } from "@/lib/env";
import { createProjectSchema } from "@/lib/validation";
import { errorToResponse, parseWithSchema, readJsonBody } from "@/lib/server/errors";
import { createProjectWithInitialRun } from "@/lib/server/projects";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function POST(request: Request): Promise<Response> {
  try {
    const config = getConfig();
    const workspaceId = await requireWorkspaceId();
    const body = await readJsonBody(request);
    const { prompt, stack } = parseWithSchema(body, createProjectSchema(config.limits.maxPromptChars));
    const result = await createProjectWithInitialRun({ workspaceId, prompt, stack, config });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
