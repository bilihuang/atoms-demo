export type ApiCallSuccess<T> = { ok: true; data: T };
export type ApiCallFailure = { ok: false; error: string; code?: string; status: number };
export type ApiCallResult<T> = ApiCallSuccess<T> | ApiCallFailure;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

export async function readApiError(response: Response): Promise<{ message: string; code?: string }> {
  try {
    const data = await response.json();
    const error = asRecord(asRecord(data)?.error);
    const message = typeof error?.message === "string" && error.message ? error.message : null;
    const code = typeof error?.code === "string" ? error.code : undefined;
    return { message: message ?? `请求失败（HTTP ${response.status}）`, code };
  } catch {
    return { message: `请求失败（HTTP ${response.status}）` };
  }
}

/** Small typed fetch wrapper for browser requests to same-origin JSON APIs. */
export async function postJson<T>(url: string, body?: unknown): Promise<ApiCallResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "网络异常，请稍后重试。", status: 0 };
  }

  if (!response.ok) {
    const { message, code } = await readApiError(response);
    return { ok: false, error: message, code, status: response.status };
  }

  try {
    const data = (await response.json()) as T;
    return { ok: true, data };
  } catch {
    return { ok: false, error: "服务响应格式异常，请稍后重试。", status: response.status };
  }
}
