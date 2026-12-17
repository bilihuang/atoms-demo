import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { appKv } from "@/lib/db/schema";
import {
  KV_MAX_KEYS_PER_NAMESPACE,
  serializeKvValue,
  validateKvKey,
} from "@/lib/kv";
import { AppError } from "./errors";

function requireKey(rawKey: unknown): string {
  const result = validateKvKey(rawKey);
  if (!result.ok) throw new AppError(400, "invalid-kv-key", result.error);
  return result.key;
}

export async function getKvValue(namespace: string, rawKey: unknown): Promise<unknown> {
  const key = requireKey(rawKey);
  const [row] = await getDb()
    .select({ value: appKv.value })
    .from(appKv)
    .where(and(eq(appKv.namespace, namespace), eq(appKv.key, key)))
    .limit(1);
  return row?.value ?? null;
}

export async function listKvKeys(namespace: string): Promise<string[]> {
  const rows = await getDb()
    .select({ key: appKv.key })
    .from(appKv)
    .where(eq(appKv.namespace, namespace))
    .orderBy(asc(appKv.key));
  return rows.map((row) => row.key);
}

export async function setKvValue(
  namespace: string,
  rawKey: unknown,
  rawValue: unknown,
): Promise<void> {
  const key = requireKey(rawKey);
  const serialized = serializeKvValue(rawValue);
  if (!serialized.ok) throw new AppError(400, "invalid-kv-value", serialized.error);

  const db = getDb();
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ key: appKv.key })
      .from(appKv)
      .where(and(eq(appKv.namespace, namespace), eq(appKv.key, key)))
      .limit(1);

    if (!existing) {
      const [row] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(appKv)
        .where(eq(appKv.namespace, namespace));
      if ((row?.count ?? 0) >= KV_MAX_KEYS_PER_NAMESPACE) {
        throw new AppError(
          409,
          "kv-quota-exceeded",
          `单个应用最多保存 ${KV_MAX_KEYS_PER_NAMESPACE} 个数据键。`,
        );
      }
    }

    await tx
      .insert(appKv)
      .values({
        namespace,
        key,
        value: serialized.value,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [appKv.namespace, appKv.key],
        set: { value: serialized.value, updatedAt: new Date() },
      });
  });
}

export async function removeKvValue(namespace: string, rawKey: unknown): Promise<void> {
  const key = requireKey(rawKey);
  await getDb()
    .delete(appKv)
    .where(and(eq(appKv.namespace, namespace), eq(appKv.key, key)));
}
