import { z } from "zod";

/** Messages accepted from the sandboxed preview iframe. */
export const runtimeMessageSchema = z.discriminatedUnion("type", [
  z.object({
    source: z.literal("atoms-runtime"),
    type: z.literal("ready"),
  }),
  z.object({
    source: z.literal("atoms-runtime"),
    type: z.literal("console"),
    level: z.enum(["error", "warn"]),
    message: z.string().max(8_000),
  }),
  z.object({
    source: z.literal("atoms-runtime"),
    type: z.literal("storage:request"),
    id: z.string().min(1).max(64),
    op: z.enum(["get", "set", "remove", "keys"]),
    key: z.string().max(200).optional(),
    value: z.unknown().optional(),
  }),
]);

export type RuntimeMessage = z.infer<typeof runtimeMessageSchema>;

export interface PreviewLogEntry {
  id: string;
  level: "error" | "warn";
  message: string;
  at: number;
}

export interface StorageSuccessResponse {
  source: "atoms-host";
  type: "storage:response";
  id: string;
  ok: true;
  result?: unknown;
}

export interface StorageErrorResponse {
  source: "atoms-host";
  type: "storage:response";
  id: string;
  ok: false;
  error: string;
}

export type StorageResponse = StorageSuccessResponse | StorageErrorResponse;

export function parseRuntimeMessage(data: unknown): RuntimeMessage | null {
  const parsed = runtimeMessageSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export function storageSuccess(id: string, result?: unknown): StorageSuccessResponse {
  return { source: "atoms-host", type: "storage:response", id, ok: true, result };
}

export function storageFailure(id: string, error: string): StorageErrorResponse {
  return { source: "atoms-host", type: "storage:response", id, ok: false, error };
}
