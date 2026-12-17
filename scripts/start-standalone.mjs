// Runs the exact output Vercel/Docker use without `next start`'s standalone warning.
// The build artifacts are ignored by git; copy static assets into the standalone
// bundle first, then load local env (if present) before starting the server.
import { cpSync, existsSync } from "node:fs";
import process from "node:process";

const standaloneServer = ".next/standalone/server.js";
if (!existsSync(standaloneServer)) {
  console.error("找不到 .next/standalone/server.js，请先运行 pnpm build。");
  process.exit(1);
}

if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}
process.env.NODE_ENV ??= "production";

if (existsSync(".next/static") && existsSync(".next/standalone")) {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
}

await import("../.next/standalone/server.js");
