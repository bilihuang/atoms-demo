import type { ProjectPlan } from "./agents/schemas";
import type { AgentId } from "./agents/team";

export type StackId = "react" | "vue";
export type RunStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export type MessageRole = "user" | "assistant";
export type MessageKind = "text" | "plan" | "version";
export type StepStatus = "running" | "done" | "error";
export type QaSeverity = "blocking" | "nit";
export type QaIssueSource = "rules" | "review";

export interface QaIssue {
  severity: QaSeverity;
  title: string;
  detail: string;
  requirement?: string;
  source: QaIssueSource;
}

export interface QaOutcome {
  verdict: "pass" | "fix";
  issues: QaIssue[];
  attempts: number;
  repaired: boolean;
  semanticChecked: boolean;
  summary?: string;
}

export interface PlanMessageData {
  plan: ProjectPlan;
}

export interface VersionMessageData {
  versionId: string;
  versionNumber: number;
  summary: string;
  qa: QaOutcome;
  repaired: boolean;
}

export type MessageData = PlanMessageData | VersionMessageData;

export interface MessageView {
  id: string;
  role: MessageRole;
  agent: AgentId | null;
  kind: MessageKind;
  content: string;
  data: MessageData | null;
  createdAt: string;
}

export interface VersionMeta {
  id: string;
  number: number;
  summary: string;
  parentVersionId: string | null;
  authorAgent: "william";
  createdAt: string;
}

export type ProjectFiles = Record<string, string>;

export interface VersionView extends VersionMeta {
  html: string;
  /** Full Vite/React project source for React versions; null for legacy HTML versions. */
  files: ProjectFiles | null;
}

export interface RunSummary {
  id: string;
  status: RunStatus;
  error: string | null;
  /** Final QA outcome, persisted so failure details remain available after reload. */
  qa: QaOutcome | null;
  userMessageId: string;
  createdAt: string;
  finishedAt: string | null;
}

export interface PublicationView {
  slug: string;
  versionId: string;
  versionNumber: number;
  updatedAt: string;
}

export interface ProjectListItem {
  id: string;
  name: string;
  summary: string;
  stack: StackId;
  currentVersionNumber: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectState {
  project: {
    id: string;
    name: string;
    summary: string;
    brief: ProjectPlan | null;
    stack: StackId;
    currentVersionId: string | null;
    createdAt: string;
    updatedAt: string;
  };
  messages: MessageView[];
  versions: VersionMeta[];
  currentVersion: VersionView | null;
  latestRun: RunSummary | null;
  publication: PublicationView | null;
}

export interface PublicAppData {
  slug: string;
  html: string;
  versionNumber: number;
  summary: string;
}

export interface CreateProjectResponse {
  projectId: string;
  runId: string;
}

export interface CreateRunResponse {
  runId: string;
  userMessage: MessageView;
}

export interface VersionResponse {
  version: VersionView;
}

export interface RestoreVersionResponse {
  version: VersionView;
  message: MessageView;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export type RunEvent =
  | { type: "run.started"; runId: string }
  | {
      type: "step";
      stepId: string;
      agent: AgentId;
      label: string;
      status: StepStatus;
      attempt?: number;
      detail?: string;
    }
  | { type: "plan"; messageId: string; plan: ProjectPlan }
  | { type: "build.progress"; agent: "william"; attempt: number; chars: number; lines: number }
  | { type: "qa"; attempt: number; outcome: QaOutcome }
  | { type: "message"; message: MessageView }
  | {
      type: "version";
      version: VersionMeta;
      html: string;
      files: ProjectFiles | null;
      messageId: string;
    }
  | {
      type: "run.completed";
      runId: string;
      versionId: string;
      versionNumber: number;
      messageId: string;
    }
  | {
      type: "run.failed";
      runId: string;
      status: "failed" | "cancelled";
      message: string;
      code?: string;
      qa?: QaOutcome | null;
    };

export function isTerminalRunStatus(status: RunStatus): boolean {
  return status === "succeeded" || status === "failed" || status === "cancelled";
}

export function isRunFailureStatus(status: RunStatus): status is "failed" | "cancelled" {
  return status === "failed" || status === "cancelled";
}
