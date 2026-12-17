import {
  getKvValue,
  listKvKeys,
  removeKvValue,
  setKvValue,
} from "./kv";
import { errorToResponse, AppError, parseWithSchema, readJsonBody } from "./errors";
import { kvSetBodySchema } from "@/lib/validation";

/**
 * Shared JSON API for the generated-app storage bridge. Callers resolve and
 * authorize the namespace; this function validates keys/values and maps methods.
 */
export async function handleKvRequest(request: Request, namespace: string): Promise<Response> {
  try {
    const method = request.method.toUpperCase();
    const url = new URL(request.url);

    if (method === "GET") {
      if (url.searchParams.has("keys")) {
        return Response.json({ keys: await listKvKeys(namespace) });
      }
      if (!url.searchParams.has("key")) {
        throw new AppError(400, "missing-key", "缺少 key 参数。");
      }
      const value = await getKvValue(namespace, url.searchParams.get("key") ?? "");
      return Response.json({ value });
    }

    if (method === "PUT") {
      const body = await readJsonBody(request);
      const parsed = parseWithSchema(body, kvSetBodySchema);
      await setKvValue(namespace, parsed.key, parsed.value);
      return Response.json({ ok: true });
    }

    if (method === "DELETE") {
      if (!url.searchParams.has("key")) {
        throw new AppError(400, "missing-key", "缺少 key 参数。");
      }
      await removeKvValue(namespace, url.searchParams.get("key") ?? "");
      return Response.json({ ok: true });
    }

    throw new AppError(405, "method-not-allowed", "不支持的存储操作。");
  } catch (error) {
    return errorToResponse(error);
  }
}
