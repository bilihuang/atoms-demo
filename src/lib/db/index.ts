import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getConfig } from "@/lib/env";
import * as schema from "./schema";

/**
 * 在 Node runtime 中复用一个惰性创建的 PostgreSQL 连接。
 * 放在 globalThis 上是为了避免 Next.js 开发模式的 HMR 为每次重载新建连接池。
 */
function createDatabase(databaseUrl: string) {
  const needsSsl =
    /[?&]sslmode=(require|verify-ca|verify-full)\b/.test(databaseUrl) ||
    databaseUrl.includes(".neon.tech");
  const client = postgres(databaseUrl, {
    max: 1,
    prepare: false,
    idle_timeout: 20,
    connect_timeout: 15,
    ssl: needsSsl ? "require" : undefined,
  });
  return drizzle(client, { schema });
}

export type Database = ReturnType<typeof createDatabase>;

const globalForDatabase = globalThis as unknown as { __atomsDemoDatabase?: Database };

export function getDb(): Database {
  if (!globalForDatabase.__atomsDemoDatabase) {
    const config = getConfig();
    globalForDatabase.__atomsDemoDatabase = createDatabase(config.databaseUrl);
  }
  return globalForDatabase.__atomsDemoDatabase;
}

/** Close the shared pool so tests and shutdown hooks can exit without idle sockets. */
export async function closeDatabase(): Promise<void> {
  const database = globalForDatabase.__atomsDemoDatabase;
  if (!database) return;
  globalForDatabase.__atomsDemoDatabase = undefined;
  await database.$client.end({ timeout: 5 });
}
