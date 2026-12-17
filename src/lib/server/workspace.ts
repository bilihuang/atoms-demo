import { cookies, headers } from "next/headers";
import { getDb } from "@/lib/db";
import { workspaces } from "@/lib/db/schema";
import {
  WORKSPACE_COOKIE,
  WORKSPACE_HEADER,
  isUuid,
  pickWorkspaceId,
} from "@/lib/workspace";
import { AppError } from "./errors";

/** Read identity from the browser cookie, falling back to the upstream header for the first request. */
export async function getWorkspaceId(): Promise<string | null> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  return pickWorkspaceId(
    cookieStore.get(WORKSPACE_COOKIE)?.value,
    headerStore.get(WORKSPACE_HEADER),
  );
}

export async function requireWorkspaceId(): Promise<string> {
  const workspaceId = await getWorkspaceId();
  if (!isUuid(workspaceId)) {
    throw new AppError(401, "workspace-missing", "无法识别当前工作区，请刷新页面后重试。");
  }
  return workspaceId;
}

/** Ensure the anonymous workspace row exists before writing dependent rows. */
export async function ensureWorkspace(workspaceId: string): Promise<void> {
  await getDb().insert(workspaces).values({ id: workspaceId }).onConflictDoNothing();
}
