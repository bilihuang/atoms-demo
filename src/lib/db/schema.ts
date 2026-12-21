import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { ProjectPlan } from "@/lib/agents/schemas";
import type { AgentId } from "@/lib/agents/team";
import type {
  MessageData,
  MessageKind,
  MessageRole,
  ProjectFiles,
  QaOutcome,
  RunStatus,
  StackId,
} from "@/lib/types";

const createdAtColumn = () =>
  timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull();

const updatedAtColumn = () =>
  timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull();

/** 匿名工作区：ID 即 cookie 中的 bearer 能力，不是用户账号。 */
export const workspaces = pgTable("workspaces", {
  id: uuid("id").primaryKey(),
  createdAt: createdAtColumn(),
});

/** 项目：bili 的 brief 作为后续迭代的持久上下文。 */
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull().default("未命名应用"),
    summary: text("summary").notNull().default(""),
    brief: jsonb("brief").$type<ProjectPlan | null>(),
    type: text("type").notNull().default("web"),
    // Frontend stack is chosen at project creation and is immutable afterwards.
    stack: text("stack").$type<StackId>().notNull().default("react"),
    currentVersionId: uuid("current_version_id"),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    index("projects_workspace_updated_idx").on(table.workspaceId, table.updatedAt),
    check("projects_stack_check", sql`${table.stack} in ('react', 'vue')`),
  ],
);

/** 聊天消息；plan / version 卡的载荷保存在 data JSONB 中。 */
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    role: text("role").$type<MessageRole>().notNull(),
    agent: text("agent").$type<AgentId | null>(),
    kind: text("kind").$type<MessageKind>().notNull().default("text"),
    content: text("content").notNull(),
    data: jsonb("data").$type<MessageData | null>(),
    createdAt: createdAtColumn(),
  },
  (table) => [index("messages_project_created_idx").on(table.projectId, table.createdAt)],
);

/** 一次生成运行。queued/running 是活跃状态；部分唯一索引保证单项目单活跃运行。 */
export const runs = pgTable(
  "runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userMessageId: uuid("user_message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    status: text("status").$type<RunStatus>().notNull().default("queued"),
    plan: jsonb("plan").$type<ProjectPlan | null>(),
    // Final QA details for the run, kept so a failed run can explain its blocking issues after reload.
    qa: jsonb("qa").$type<QaOutcome | null>(),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true, mode: "date" }),
    finishedAt: timestamp("finished_at", { withTimezone: true, mode: "date" }),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("runs_project_created_idx").on(table.projectId, table.createdAt),
    index("runs_workspace_created_idx").on(table.workspaceId, table.createdAt),
    uniqueIndex("runs_one_active_per_project_idx")
      .on(table.projectId)
      .where(sql`${table.status} in ('queued', 'running')`),
  ],
);

/** 应用版本是不可变完整快照，number 在项目内递增。 */
export const versions = pgTable(
  "versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    // Compiled preview HTML. Legacy single-file versions also keep source here.
    html: text("html").notNull(),
    // Nullable for legacy HTML versions; React versions store the full project.
    files: jsonb("files").$type<ProjectFiles | null>(),
    summary: text("summary").notNull(),
    plan: jsonb("plan").$type<ProjectPlan>().notNull(),
    authorAgent: text("author_agent").$type<"william">().notNull().default("william"),
    parentVersionId: uuid("parent_version_id"),
    createdAt: createdAtColumn(),
  },
  (table) => [uniqueIndex("versions_project_number_idx").on(table.projectId, table.number)],
);

/** 生成应用的数据存储：namespace + key 唯一，值为 JSONB。 */
export const appKv = pgTable(
  "app_kv",
  {
    namespace: text("namespace").notNull(),
    key: text("key").notNull(),
    // Nullable because a JSON value may legitimately be `null`; the primary key still requires the row.
    value: jsonb("value").$type<unknown>(),
    updatedAt: updatedAtColumn(),
  },
  (table) => [
    primaryKey({ columns: [table.namespace, table.key] }),
    index("app_kv_namespace_idx").on(table.namespace),
  ],
);

/** 一个项目最多一个公开链接；slug 稳定，versionId 指向当前发布快照。 */
export const publications = pgTable("publications", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id")
    .notNull()
    .unique()
    .references(() => projects.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  versionId: uuid("version_id")
    .notNull()
    .references(() => versions.id, { onDelete: "cascade" }),
  createdAt: createdAtColumn(),
  updatedAt: updatedAtColumn(),
});

export const schema = {
  workspaces,
  projects,
  messages,
  runs,
  versions,
  appKv,
  publications,
};

export type Workspace = typeof workspaces.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Run = typeof runs.$inferSelect;
export type Version = typeof versions.$inferSelect;
export type Publication = typeof publications.$inferSelect;
export type AppKvRow = typeof appKv.$inferSelect;
