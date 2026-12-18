import { and, eq, gte, inArray, sql } from "drizzle-orm";
import type { AppConfig } from "@/lib/env";
import { getDb } from "@/lib/db";
import {
  messages,
  projects,
  runs,
  versions,
  workspaces,
  type Project,
  type Run,
} from "@/lib/db/schema";
import { getUtcDayStart, isQuotaExceeded } from "@/lib/rate-limit";
import type { CreateRunResponse, MessageView, ProjectFiles, QaOutcome } from "@/lib/types";
import type { ProjectPlan } from "@/lib/agents/schemas";
import { AppError } from "./errors";
import { toMessageView, toVersionMeta } from "./views";
import { ensureWorkspace } from "./workspace";

type Selectable = Pick<ReturnType<typeof getDb>, "select">;

/**
 * Serialize quota decisions per workspace before counting. Without the row lock,
 * two concurrent requests could both observe limit-1 and create runs beyond the
 * daily cap. Callers run this inside their creation transaction.
 */
export async function assertRunQuota(
  queryable: Selectable,
  workspaceId: string,
  config: AppConfig,
): Promise<void> {
  await queryable
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .for("update");

  const [usage] = await queryable
    .select({ count: sql<number>`count(*)::int` })
    .from(runs)
    .where(and(eq(runs.workspaceId, workspaceId), gte(runs.createdAt, getUtcDayStart())));

  if (isQuotaExceeded(usage?.count ?? 0, config.limits.maxRunsPerDay)) {
    throw new AppError(
      429,
      "quota-exceeded",
      `本工作区今日的生成次数已用完（每日 ${config.limits.maxRunsPerDay} 次），请明天再试。`,
    );
  }
}

export interface RunExecutionContext {
  run: Run;
  project: Project;
  userPrompt: string;
  currentVersion: {
    number: number;
    summary: string;
    html: string;
    files: ProjectFiles | null;
  } | null;
}

export async function createRunForProject(input: {
  workspaceId: string;
  projectId: string;
  prompt: string;
  config: AppConfig;
}): Promise<CreateRunResponse> {
  await ensureWorkspace(input.workspaceId);
  const db = getDb();

  return db.transaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, input.projectId), eq(projects.workspaceId, input.workspaceId)),
      )
      .for("update");
    if (!project) {
      throw new AppError(404, "project-not-found", "项目不存在或已被删除。");
    }

    const [active] = await tx
      .select({ id: runs.id })
      .from(runs)
      .where(and(eq(runs.projectId, input.projectId), inArray(runs.status, ["queued", "running"])))
      .limit(1);
    if (active) {
      throw new AppError(409, "run-active", "这个项目已经有一项生成任务在进行，请稍候。");
    }

    await assertRunQuota(tx, input.workspaceId, input.config);

    const [userMessage] = await tx
      .insert(messages)
      .values({
        projectId: input.projectId,
        role: "user",
        agent: null,
        kind: "text",
        content: input.prompt,
      })
      .returning();

    const [run] = await tx
      .insert(runs)
      .values({
        projectId: input.projectId,
        workspaceId: input.workspaceId,
        userMessageId: userMessage.id,
      })
      .returning();

    await tx
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(eq(projects.id, project.id));

    return { runId: run.id, userMessage: toMessageView(userMessage) };
  });
}

export async function claimRun(input: {
  workspaceId: string;
  runId: string;
}): Promise<Run> {
  const db = getDb();
  const [claimed] = await db
    .update(runs)
    .set({ status: "running", startedAt: new Date() })
    .where(
      and(
        eq(runs.id, input.runId),
        eq(runs.workspaceId, input.workspaceId),
        eq(runs.status, "queued"),
      ),
    )
    .returning();

  if (claimed) return claimed;

  const [existing] = await db
    .select()
    .from(runs)
    .where(and(eq(runs.id, input.runId), eq(runs.workspaceId, input.workspaceId)))
    .limit(1);
  if (!existing) {
    throw new AppError(404, "run-not-found", "生成任务不存在。");
  }
  throw new AppError(
    409,
    "run-not-queued",
    existing.status === "running" ? "该生成任务正在运行中。" : "该生成任务已经结束。",
  );
}

export async function getRunContext(input: {
  workspaceId: string;
  runId: string;
}): Promise<RunExecutionContext> {
  const db = getDb();
  const [run] = await db
    .select()
    .from(runs)
    .where(and(eq(runs.id, input.runId), eq(runs.workspaceId, input.workspaceId)))
    .limit(1);
  if (!run) throw new AppError(404, "run-not-found", "生成任务不存在。");
  if (run.status !== "running") {
    throw new AppError(409, "run-not-active", "生成任务不在运行状态。");
  }

  const [project] = await db
    .select()
    .from(projects)
    .where(
      and(eq(projects.id, run.projectId), eq(projects.workspaceId, input.workspaceId)),
    )
    .limit(1);
  if (!project) throw new AppError(404, "project-not-found", "项目不存在或已被删除。");

  const [userMessage] = await db
    .select()
    .from(messages)
    .where(eq(messages.id, run.userMessageId))
    .limit(1);
  if (!userMessage) throw new AppError(500, "run-message-missing", "找不到这次任务的用户消息。");

  let currentVersion: RunExecutionContext["currentVersion"] = null;
  if (project.currentVersionId) {
    const [version] = await db
      .select({
        number: versions.number,
        summary: versions.summary,
        html: versions.html,
        files: versions.files,
      })
      .from(versions)
      .where(
        and(eq(versions.id, project.currentVersionId), eq(versions.projectId, project.id)),
      )
      .limit(1);
    if (version) currentVersion = version;
  }

  return { run, project, userPrompt: userMessage.content, currentVersion };
}

export async function persistPlanForRun(input: {
  workspaceId: string;
  runId: string;
  plan: ProjectPlan;
}): Promise<MessageView> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [run] = await tx
      .select()
      .from(runs)
      .where(and(eq(runs.id, input.runId), eq(runs.workspaceId, input.workspaceId)))
      .for("update");
    if (!run) throw new AppError(404, "run-not-found", "生成任务不存在。");
    if (run.status !== "running") {
      throw new AppError(409, "run-not-active", "生成任务已结束。");
    }

    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, run.projectId), eq(projects.workspaceId, input.workspaceId)),
      )
      .for("update");
    if (!project) throw new AppError(404, "project-not-found", "项目不存在或已被删除。");

    const now = new Date();
    const isFirstPlan = project.brief === null;
    const name = isFirstPlan && input.plan.title ? input.plan.title : project.name;

    await tx
      .update(projects)
      .set({
        name,
        summary: input.plan.summary,
        brief: input.plan,
        updatedAt: now,
      })
      .where(eq(projects.id, project.id));

    await tx.update(runs).set({ plan: input.plan }).where(eq(runs.id, run.id));

    const [message] = await tx
      .insert(messages)
      .values({
        projectId: project.id,
        role: "assistant",
        agent: "bili",
        kind: "plan",
        content: input.plan.summary,
        data: { plan: input.plan },
      })
      .returning();

    return toMessageView(message);
  });
}

export async function completeRunWithVersion(input: {
  workspaceId: string;
  runId: string;
  html: string;
  files: ProjectFiles | null;
  plan: ProjectPlan;
  qa: QaOutcome;
}): Promise<{
  version: ReturnType<typeof toVersionMeta>;
  message: MessageView;
}> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [run] = await tx
      .select()
      .from(runs)
      .where(and(eq(runs.id, input.runId), eq(runs.workspaceId, input.workspaceId)))
      .for("update");
    if (!run) throw new AppError(404, "run-not-found", "生成任务不存在。");
    if (run.status !== "running") {
      throw new AppError(409, "run-not-active", "生成任务已结束。");
    }

    const [project] = await tx
      .select()
      .from(projects)
      .where(and(eq(projects.id, run.projectId), eq(projects.workspaceId, input.workspaceId)))
      .for("update");
    if (!project) throw new AppError(404, "project-not-found", "项目不存在或已被删除。");

    const [maxRow] = await tx
      .select({ max: sql<number>`coalesce(max(${versions.number}), 0)::int` })
      .from(versions)
      .where(eq(versions.projectId, project.id));
    const number = (maxRow?.max ?? 0) + 1;

    const [version] = await tx
      .insert(versions)
      .values({
        projectId: project.id,
        number,
        html: input.html,
        files: input.files,
        summary: input.plan.summary,
        plan: input.plan,
        parentVersionId: project.currentVersionId,
      })
      .returning();

    const now = new Date();
    const checkPhrase = input.qa.semanticChecked
      ? "neve 语义复核"
      : "neve 规则与编译检查";
    const [message] = await tx
      .insert(messages)
      .values({
        projectId: project.id,
        role: "assistant",
        agent: "william",
        kind: "version",
        content: `已完成 v${number}，并通过${checkPhrase}。可在右侧直接预览，或继续对话修改。`,
        data: {
          versionId: version.id,
          versionNumber: number,
          summary: version.summary,
          qa: input.qa,
          repaired: input.qa.repaired,
        },
      })
      .returning();

    await tx
      .update(projects)
      .set({
        name: project.name === "未命名应用" && input.plan.title ? input.plan.title : project.name,
        summary: input.plan.summary,
        brief: input.plan,
        currentVersionId: version.id,
        updatedAt: now,
      })
      .where(eq(projects.id, project.id));

    await tx
      .update(runs)
      .set({ status: "succeeded", finishedAt: now, error: null, qa: input.qa })
      .where(eq(runs.id, run.id));

    return { version: toVersionMeta(version), message: toMessageView(message) };
  });
}

export async function finishRun(input: {
  workspaceId: string;
  runId: string;
  status: "failed" | "cancelled";
  error?: string | null;
  qa?: QaOutcome | null;
}): Promise<void> {
  await getDb()
    .update(runs)
    .set({
      status: input.status,
      error: input.error ?? null,
      qa: input.qa ?? null,
      finishedAt: new Date(),
    })
    .where(
      and(
        eq(runs.id, input.runId),
        eq(runs.workspaceId, input.workspaceId),
        inArray(runs.status, ["queued", "running"]),
      ),
    );
}

export async function retryRun(input: {
  workspaceId: string;
  runId: string;
  config: AppConfig;
}): Promise<CreateRunResponse> {
  await ensureWorkspace(input.workspaceId);
  const db = getDb();

  return db.transaction(async (tx) => {
    const [original] = await tx
      .select()
      .from(runs)
      .where(and(eq(runs.id, input.runId), eq(runs.workspaceId, input.workspaceId)))
      .limit(1);
    if (!original) throw new AppError(404, "run-not-found", "生成任务不存在。");
    if (original.status !== "failed" && original.status !== "cancelled") {
      throw new AppError(409, "run-not-retryable", "只有失败或已停止的任务可以重试。");
    }

    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, original.projectId), eq(projects.workspaceId, input.workspaceId)),
      )
      .for("update");
    if (!project) throw new AppError(404, "project-not-found", "项目不存在或已被删除。");

    const [active] = await tx
      .select({ id: runs.id })
      .from(runs)
      .where(
        and(eq(runs.projectId, project.id), inArray(runs.status, ["queued", "running"])),
      )
      .limit(1);
    if (active) {
      throw new AppError(409, "run-active", "这个项目已经有一项生成任务在进行，请稍候。");
    }

    await assertRunQuota(tx, input.workspaceId, input.config);

    const [run] = await tx
      .insert(runs)
      .values({
        projectId: project.id,
        workspaceId: input.workspaceId,
        userMessageId: original.userMessageId,
      })
      .returning();

    const [userMessage] = await tx
      .select()
      .from(messages)
      .where(eq(messages.id, original.userMessageId))
      .limit(1);
    if (!userMessage) throw new AppError(500, "run-message-missing", "找不到这次任务的用户消息。");

    await tx
      .update(projects)
      .set({ updatedAt: new Date() })
      .where(eq(projects.id, project.id));

    return { runId: run.id, userMessage: toMessageView(userMessage) };
  });
}

export async function cancelRun(input: {
  workspaceId: string;
  runId: string;
}): Promise<void> {
  const db = getDb();
  const [cancelled] = await db
    .update(runs)
    .set({ status: "cancelled", finishedAt: new Date(), error: null })
    .where(
      and(
        eq(runs.id, input.runId),
        eq(runs.workspaceId, input.workspaceId),
        inArray(runs.status, ["queued", "running"]),
      ),
    )
    .returning({ id: runs.id });
  if (cancelled) return;

  const [existing] = await db
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.id, input.runId), eq(runs.workspaceId, input.workspaceId)))
    .limit(1);
  if (!existing) throw new AppError(404, "run-not-found", "生成任务不存在。");
  throw new AppError(409, "run-not-cancellable", "该任务已经结束，无法停止。");
}
