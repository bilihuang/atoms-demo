import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { messages, projects, runs, versions } from "@/lib/db/schema";
import type { QaOutcome, RestoreVersionResponse, VersionView } from "@/lib/types";
import { AppError } from "./errors";
import { toMessageView, toVersionView } from "./views";

/** Read one owned version snapshot, including its HTML. */
export async function getVersionForWorkspace(input: {
  workspaceId: string;
  projectId: string;
  versionId: string;
}): Promise<VersionView> {
  const db = getDb();
  const [row] = await db
    .select({ version: versions })
    .from(versions)
    .innerJoin(projects, eq(projects.id, versions.projectId))
    .where(
      and(
        eq(versions.id, input.versionId),
        eq(versions.projectId, input.projectId),
        eq(projects.workspaceId, input.workspaceId),
      ),
    )
    .limit(1);
  if (!row) throw new AppError(404, "version-not-found", "版本不存在。");
  return toVersionView(row.version);
}

const FALLBACK_RESTORE_QA: QaOutcome = {
  verdict: "pass",
  issues: [],
  attempts: 1,
  repaired: false,
  semanticChecked: false,
  summary: "从历史版本恢复",
};

/**
 * Restore an older snapshot by creating a new immutable version with that
 * snapshot's content. Keeping the current version as the newest version means
 * subsequent iterations stay linear and published/stale comparisons remain
 * unambiguous. The source version and all other history are left untouched.
 */
export async function restoreVersion(input: {
  workspaceId: string;
  projectId: string;
  versionId: string;
}): Promise<RestoreVersionResponse> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.id, input.projectId),
          eq(projects.workspaceId, input.workspaceId),
        ),
      )
      .for("update");
    if (!project) throw new AppError(404, "project-not-found", "项目不存在或已被删除。");

    // A restore is a version mutation; let any in-flight generation finish and
    // keep the single-active-run invariant intact.
    const [active] = await tx
      .select({ id: runs.id })
      .from(runs)
      .where(
        and(eq(runs.projectId, project.id), inArray(runs.status, ["queued", "running"])),
      )
      .limit(1);
    if (active) {
      throw new AppError(409, "run-active", "项目正在生成新版本，请稍后再恢复历史版本。");
    }

    const [source] = await tx
      .select()
      .from(versions)
      .where(and(eq(versions.id, input.versionId), eq(versions.projectId, project.id)))
      .limit(1);
    if (!source) throw new AppError(404, "version-not-found", "版本不存在。");
    if (project.currentVersionId === source.id) {
      throw new AppError(409, "version-current", "当前版本已经是这个版本。");
    }

    const [maxRow] = await tx
      .select({ max: sql<number>`coalesce(max(${versions.number}), 0)::int` })
      .from(versions)
      .where(eq(versions.projectId, project.id));
    const number = (maxRow?.max ?? 0) + 1;

    // Preserve the source version's original QA verdict, so the restored
    // snapshot doesn't claim a fresh verification run that never happened.
    const versionMessages = await tx
      .select()
      .from(messages)
      .where(and(eq(messages.projectId, project.id), eq(messages.kind, "version")))
      .orderBy(desc(messages.createdAt), desc(messages.id));
    const sourceMessage = versionMessages.find(
      (message) =>
        message.data !== null && "versionId" in message.data && message.data.versionId === source.id,
    );
    const sourceData =
      sourceMessage?.data && "versionId" in sourceMessage.data ? sourceMessage.data : null;
    const qa = sourceData?.qa ?? FALLBACK_RESTORE_QA;
    const repaired = sourceData?.repaired ?? qa.repaired;

    const [restored] = await tx
      .insert(versions)
      .values({
        projectId: project.id,
        number,
        html: source.html,
        files: source.files,
        summary: source.summary,
        plan: source.plan,
        parentVersionId: project.currentVersionId,
        authorAgent: source.authorAgent,
      })
      .returning();

    const [message] = await tx
      .insert(messages)
      .values({
        projectId: project.id,
        role: "assistant",
        // Restore is a project action, not a new agent generation.
        agent: null,
        kind: "version",
        content: `已从 Version ${source.number} 恢复，并保存为 Version ${number}。旧版本保持不变。`,
        data: {
          versionId: restored.id,
          versionNumber: number,
          summary: restored.summary,
          qa,
          repaired,
        },
      })
      .returning();

    await tx
      .update(projects)
      .set({
        currentVersionId: restored.id,
        summary: source.summary,
        brief: source.plan,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, project.id));

    return {
      version: toVersionView(restored),
      message: toMessageView(message),
    };
  });
}
