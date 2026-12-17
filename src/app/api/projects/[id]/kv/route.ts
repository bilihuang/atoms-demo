import { previewNamespace } from "@/lib/kv";
import { isUuid } from "@/lib/workspace";
import { errorToResponse, AppError } from "@/lib/server/errors";
import { handleKvRequest } from "@/lib/server/kv-api";
import { findProjectForWorkspace } from "@/lib/server/projects";
import { requireWorkspaceId } from "@/lib/server/workspace";

function methodNotAllowed(): Response {
  return Response.json(
    { error: { code: "method-not-allowed", message: "不支持的请求方法。" } },
    { status: 405 },
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleKvForProject(request, context, "GET");
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleKvForProject(request, context, "PUT");
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleKvForProject(request, context, "DELETE");
}

async function handleKvForProject(
  request: Request,
  context: { params: Promise<{ id: string }> },
  method: "GET" | "PUT" | "DELETE",
): Promise<Response> {
  if (request.method !== method) return methodNotAllowed();
  try {
    const { id } = await context.params;
    if (!isUuid(id)) throw new AppError(404, "project-not-found", "项目不存在。");
    const workspaceId = await requireWorkspaceId();
    const project = await findProjectForWorkspace(id, workspaceId);
    if (!project) throw new AppError(404, "project-not-found", "项目不存在。");
    return await handleKvRequest(request, previewNamespace(project.id));
  } catch (error) {
    return errorToResponse(error);
  }
}
