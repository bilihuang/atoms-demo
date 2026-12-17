import { and, desc, eq } from "drizzle-orm";
import type { AppConfig } from "@/lib/env";
import { getDb } from "@/lib/db";
import {
  messages,
  projects,
  publications,
  runs,
  versions,
  type Project,
} from "@/lib/db/schema";
import type {
  CreateProjectResponse,
  ProjectListItem,
  ProjectState,
  PublicAppData,
} from "@/lib/types";
import { toMessageView, toRunSummary, toVersionMeta, toVersionView } from "./views";
import { assertRunQuota } from "./runs";
import { ensureWorkspace } from "./workspace";

export async function listProjects(workspaceId: string): Promise<ProjectListItem[]> {
  const db = getDb();
  const rows = await db
    .select({ project: projects, versionNumber: versions.number })
    .from(projects)
    .leftJoin(versions, eq(versions.id, projects.currentVersionId))
    .where(eq(projects.workspaceId, workspaceId))
    .orderBy(desc(projects.updatedAt))
    .limit(60);

  return rows.map(({ project, versionNumber }) => ({
    id: project.id,
    name: project.name,
    summary: project.summary,
    currentVersionNumber: versionNumber ?? null,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  }));
}

export async function findProjectForWorkspace(
  projectId: string,
  workspaceId: string,
): Promise<Project | null> {
  const db = getDb();
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)))
    .limit(1);
  return project ?? null;
}

export async function createProjectWithInitialRun(input: {
  workspaceId: string;
  prompt: string;
  config: AppConfig;
}): Promise<CreateProjectResponse> {
  await ensureWorkspace(input.workspaceId);
  const db = getDb();

  return db.transaction(async (tx) => {
    await assertRunQuota(tx, input.workspaceId, input.config);

    const [project] = await tx
      .insert(projects)
      .values({ workspaceId: input.workspaceId })
      .returning({ id: projects.id });

    const [userMessage] = await tx
      .insert(messages)
      .values({
        projectId: project.id,
        role: "user",
        agent: null,
        kind: "text",
        content: input.prompt,
      })
      .returning({ id: messages.id });

    const [run] = await tx
      .insert(runs)
      .values({
        projectId: project.id,
        workspaceId: input.workspaceId,
        userMessageId: userMessage.id,
      })
      .returning({ id: runs.id });

    return { projectId: project.id, runId: run.id };
  });
}

export async function getProjectState(
  projectId: string,
  workspaceId: string,
): Promise<ProjectState | null> {
  const db = getDb();
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.workspaceId, workspaceId)))
    .limit(1);
  if (!project) return null;

  const [messageRows, versionRows, latestRunRows, publicationRows] = await Promise.all([
    db
      .select()
      .from(messages)
      .where(eq(messages.projectId, projectId))
      .orderBy(messages.createdAt, messages.id),
    db
      .select()
      .from(versions)
      .where(eq(versions.projectId, projectId))
      .orderBy(versions.number),
    db
      .select()
      .from(runs)
      .where(eq(runs.projectId, projectId))
      .orderBy(desc(runs.createdAt), desc(runs.id))
      .limit(1),
    db
      .select({
        slug: publications.slug,
        versionId: publications.versionId,
        updatedAt: publications.updatedAt,
        versionNumber: versions.number,
      })
      .from(publications)
      .innerJoin(versions, eq(publications.versionId, versions.id))
      .where(eq(publications.projectId, projectId))
      .limit(1),
  ]);

  let currentVersion: ProjectState["currentVersion"] = null;
  if (project.currentVersionId) {
    const currentRow = versionRows.find((row) => row.id === project.currentVersionId);
    if (currentRow) currentVersion = toVersionView(currentRow);
  }

  const latestRun = latestRunRows[0] ? toRunSummary(latestRunRows[0]) : null;
  const publicationRow = publicationRows[0];
  const publication = publicationRow
    ? {
        slug: publicationRow.slug,
        versionId: publicationRow.versionId,
        versionNumber: publicationRow.versionNumber,
        updatedAt: publicationRow.updatedAt.toISOString(),
      }
    : null;

  return {
    project: {
      id: project.id,
      name: project.name,
      summary: project.summary,
      brief: project.brief,
      currentVersionId: project.currentVersionId,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
    },
    messages: messageRows.map(toMessageView),
    versions: versionRows.map(toVersionMeta),
    currentVersion,
    latestRun,
    publication,
  };
}

export async function getPublicAppData(slug: string): Promise<PublicAppData | null> {
  const db = getDb();
  const [row] = await db
    .select({
      slug: publications.slug,
      html: versions.html,
      versionNumber: versions.number,
      summary: versions.summary,
    })
    .from(publications)
    .innerJoin(versions, eq(publications.versionId, versions.id))
    .where(eq(publications.slug, slug))
    .limit(1);
  return row ?? null;
}
