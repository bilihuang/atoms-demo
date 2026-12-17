import { publicNamespace } from "@/lib/kv";
import { isSlug } from "@/lib/validation";
import { errorToResponse, AppError } from "@/lib/server/errors";
import { handleKvRequest } from "@/lib/server/kv-api";
import { isPublishedSlug } from "@/lib/server/publications";
import { requireWorkspaceId } from "@/lib/server/workspace";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handlePublicKv(request, context);
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handlePublicKv(request, context);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return handlePublicKv(request, context);
}

async function handlePublicKv(
  request: Request,
  context: { params: Promise<{ slug: string }> },
): Promise<Response> {
  try {
    const { slug } = await context.params;
    if (!isSlug(slug)) throw new AppError(404, "app-not-found", "应用不存在。");
    if (!(await isPublishedSlug(slug))) {
      throw new AppError(404, "app-not-found", "应用不存在或尚未发布。");
    }
    const visitorWorkspaceId = await requireWorkspaceId();
    return await handleKvRequest(request, publicNamespace(slug, visitorWorkspaceId));
  } catch (error) {
    return errorToResponse(error);
  }
}
