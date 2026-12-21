import { getConfig } from "@/lib/env";
import { inferStackFromPrompt } from "@/lib/stacks";
import { createProjectSchema } from "@/lib/validation";
import { errorToResponse, parseWithSchema, readJsonBody } from "@/lib/server/errors";
import { createProjectWithInitialRun } from "@/lib/server/projects";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function POST(request: Request): Promise<Response> {
  try {
    const config = getConfig();
    const workspaceId = await requireWorkspaceId();
    const body = await readJsonBody(request);
    const { prompt, stack: requestedStack } = parseWithSchema(
      body,
      createProjectSchema(config.limits.maxPromptChars),
    );
    const stack = requestedStack ?? inferStackFromPrompt(prompt);
    const result = await createProjectWithInitialRun({ workspaceId, prompt, stack, config });
    return Response.json(result, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
