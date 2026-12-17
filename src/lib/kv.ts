export const KV_KEY_MAX_LENGTH = 100;
export const KV_VALUE_MAX_BYTES = 64 * 1024;
export const KV_MAX_KEYS_PER_NAMESPACE = 200;

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type KvKeyResult = { ok: true; key: string } | { ok: false; error: string };

export type KvValueResult =
  | { ok: true; json: string; bytes: number; value: JsonValue }
  | { ok: false; error: string };

/** Preview data belongs to the owner's anonymous workspace; public data is per visitor. */
export function previewNamespace(projectId: string): string {
  return `preview:${projectId}`;
}

export function publicNamespace(slug: string, visitorWorkspaceId: string): string {
  return `public:${slug}:${visitorWorkspaceId}`;
}

export function validateKvKey(key: unknown): KvKeyResult {
  if (typeof key !== "string") return { ok: false, error: "key 必须是字符串" };
  if (key.length === 0) return { ok: false, error: "key 不能为空" };
  if (key.length > KV_KEY_MAX_LENGTH) {
    return { ok: false, error: `key 不能超过 ${KV_KEY_MAX_LENGTH} 个字符` };
  }
  if (key !== key.trim()) return { ok: false, error: "key 不能包含首尾空白" };
  if (/[\u0000-\u001f\u007f]/.test(key)) return { ok: false, error: "key 不能包含控制字符" };
  return { ok: true, key };
}

function isJsonValue(value: unknown, depth: number, seen: Set<object>): value is JsonValue {
  if (value === null) return true;
  if (typeof value === "string" || typeof value === "boolean") return true;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "object") return false;
  if (depth > 32) return false;

  if (Array.isArray(value)) {
    if (seen.has(value)) return false;
    seen.add(value);
    for (let index = 0; index < value.length; index += 1) {
      if (!isJsonValue(value[index], depth + 1, seen)) {
        seen.delete(value);
        return false;
      }
    }
    seen.delete(value);
    return true;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  if (seen.has(value)) return false;
  seen.add(value);
  for (const key of Object.keys(value)) {
    if (!isJsonValue((value as Record<string, unknown>)[key], depth + 1, seen)) {
      seen.delete(value);
      return false;
    }
  }
  seen.delete(value);
  return true;
}

/** Validate and normalize a JSON-compatible value before it reaches Postgres. */
export function serializeKvValue(value: unknown): KvValueResult {
  let valid: boolean;
  try {
    valid = isJsonValue(value, 0, new Set<object>());
  } catch {
    valid = false;
  }
  if (!valid) {
    return { ok: false, error: "value 必须是可序列化的 JSON 数据" };
  }

  let json: string;
  try {
    json = JSON.stringify(value);
  } catch {
    return { ok: false, error: "value 无法被序列化" };
  }
  if (typeof json !== "string") {
    return { ok: false, error: "value 无法被序列化" };
  }
  const bytes = new TextEncoder().encode(json).length;
  if (bytes > KV_VALUE_MAX_BYTES) {
    return { ok: false, error: `value 序列化后不能超过 ${Math.floor(KV_VALUE_MAX_BYTES / 1024)}KB` };
  }
  return { ok: true, json, bytes, value: JSON.parse(json) as JsonValue };
}
