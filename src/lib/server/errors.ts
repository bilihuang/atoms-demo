import { z } from "zod";

export class AppError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

export function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

/** Convert expected domain errors into stable API responses without leaking internals. */
export function errorToResponse(error: unknown): Response {
  if (error instanceof AppError) {
    return jsonError(error.status, error.code, error.message);
  }
  if (error instanceof z.ZodError) {
    const message = error.issues[0]?.message ?? "请求参数不合法";
    return jsonError(400, "invalid-input", message);
  }
  console.error("[atoms-demo] unexpected server error", {
    name: error instanceof Error ? error.name : "unknown",
    message: error instanceof Error ? error.message : "unknown",
  });
  return jsonError(500, "internal-error", "服务暂时不可用，请稍后重试。");
}

const DEFAULT_BODY_LIMIT = 512 * 1024;

/** Parse JSON with a bounded size. Returns the unknown body for Zod validation. */
export async function readJsonBody(
  request: Request,
  limitBytes: number = DEFAULT_BODY_LIMIT,
): Promise<unknown> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > limitBytes) {
    throw new AppError(413, "body-too-large", "请求内容过大。");
  }
  try {
    return await request.json();
  } catch {
    throw new AppError(400, "invalid-json", "请求体必须是合法 JSON。");
  }
}

export function parseWithSchema<T>(value: unknown, schema: z.ZodType<T>): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AppError(400, "invalid-input", parsed.error.issues[0]?.message ?? "请求参数不合法");
  }
  return parsed.data;
}
