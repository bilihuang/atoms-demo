import type { Message, Run, Version } from "@/lib/db/schema";
import type { MessageView, RunSummary, VersionMeta, VersionView } from "@/lib/types";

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

export function toVersionMeta(row: Version): VersionMeta {
  return {
    id: row.id,
    number: row.number,
    summary: row.summary,
    parentVersionId: row.parentVersionId,
    authorAgent: row.authorAgent,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toVersionView(row: Version): VersionView {
  return { ...toVersionMeta(row), html: row.html };
}

export function toRunSummary(row: Run): RunSummary {
  return {
    id: row.id,
    status: row.status,
    error: row.error,
    userMessageId: row.userMessageId,
    createdAt: row.createdAt.toISOString(),
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
  };
}
