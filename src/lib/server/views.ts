import type { Message, Run, Version } from "@/lib/db/schema";
import type { MessageView, ProjectFiles, RunSummary, VersionMeta, VersionView } from "@/lib/types";

export function toMessageView(row: Message): MessageView {
  return {
    id: row.id,
    role: row.role,
    agent: row.agent,
    kind: row.kind,
    content: row.content,
    data: row.data,
    createdAt: row.createdAt.toISOString(),
  };
}

type VersionMetaFields = Pick<
  Version,
  "id" | "number" | "summary" | "parentVersionId" | "authorAgent" | "createdAt"
>;

export function toVersionMeta(row: VersionMetaFields): VersionMeta {
  return {
    id: row.id,
    number: row.number,
    summary: row.summary,
    parentVersionId: row.parentVersionId,
    authorAgent: row.authorAgent,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toVersionView(
  row: VersionMetaFields & { html: string; files: ProjectFiles | null },
): VersionView {
  return { ...toVersionMeta(row), html: row.html, files: row.files };
}

type RunSummaryFields = Pick<
  Run,
  "id" | "status" | "error" | "qa" | "userMessageId" | "createdAt" | "finishedAt"
>;

export function toRunSummary(row: RunSummaryFields): RunSummary {
  return {
    id: row.id,
    status: row.status,
    error: row.error,
    qa: row.qa,
    userMessageId: row.userMessageId,
    createdAt: row.createdAt.toISOString(),
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
  };
}
