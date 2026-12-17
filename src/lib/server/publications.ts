import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { projects, publications, versions } from "@/lib/db/schema";
import type { PublicationView } from "@/lib/types";
import { AppError } from "./errors";

/**
 * Publish the project's current version under a stable, unguessable slug.
 * Republishing updates the same slug; older versions are never served by it.
 */
export async function publishProject(input: {
  workspaceId: string;
  projectId: string;
}): Promise<PublicationView> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [project] = await tx
      .select()
      .from(projects)
      .where(
        and(eq(projects.id, input.projectId), eq(projects.workspaceId, input.workspaceId)),
      )
      .for("update");
    if (!project) throw new AppError(404, "project-not-found", "项目不存在或已被删除。");
    if (!project.currentVersionId) {
      throw new AppError(409, "no-version", "请先生成一版应用再发布。");
    }

    const [version] = await tx
      .select({ number: versions.number })
      .from(versions)
      .where(
        and(eq(versions.id, project.currentVersionId), eq(versions.projectId, project.id)),
      )
      .limit(1);
    if (!version) throw new AppError(409, "no-version", "当前版本不存在，请重新生成。");

    const [existing] = await tx
      .select()
      .from(publications)
      .where(eq(publications.projectId, project.id))
      .for("update");

    let publication;
    if (existing) {
      [publication] = await tx
        .update(publications)
        .set({ versionId: project.currentVersionId, updatedAt: new Date() })
        .where(eq(publications.id, existing.id))
        .returning();
    } else {
      const slug = randomBytes(12).toString("base64url");
      [publication] = await tx
        .insert(publications)
        .values({
          projectId: project.id,
          slug,
          versionId: project.currentVersionId,
        })
        .returning();
    }

    return {
      slug: publication.slug,
      versionId: publication.versionId,
      versionNumber: version.number,
      updatedAt: publication.updatedAt.toISOString(),
    };
  });
}

export async function isPublishedSlug(slug: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: publications.id })
    .from(publications)
    .where(eq(publications.slug, slug))
    .limit(1);
  return Boolean(row);
}
