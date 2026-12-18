import type { ZodType } from "zod";
import type { MessageView, QaIssue, QaOutcome, RunEvent } from "@/lib/types";
import { extractHtmlDocument, validateHtmlCandidate } from "@/lib/html";
import {
  buildBuildMessages,
  buildPlanMessages,
  buildReviewMessages,
} from "./prompts";
import {
  projectPlanSchema,
  qaReviewSchema,
  type ProjectPlan,
  type QaReview,
} from "./schemas";
import { type JsonTask, type LlmMessage, type LlmProvider, LlmError } from "./gateway";

export class PipelineError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "PipelineError";
    this.code = code;
  }
}

export class QaFailureError extends PipelineError {
  readonly qa: QaOutcome;
  readonly truncated: boolean;

  constructor(message: string, qa: QaOutcome, truncated = false) {
    super(message, "qa-failed");
    this.name = "QaFailureError";
    this.qa = qa;
    this.truncated = truncated;
  }
}

export interface PipelineLimits {
  maxHtmlChars: number;
  maxOutputTokens: number;
  jsonTimeoutMs: number;
  buildTimeoutMs: number;
}

export interface PipelineHooks {
  emit: (event: RunEvent) => void;
  /** Persist the plan message (and project brief) and return its stored view. */
  onPlan: (plan: ProjectPlan) => Promise<MessageView>;
}

export interface PipelineInput {
  userPrompt: string;
  brief: ProjectPlan | null;
  currentVersion: { number: number; summary: string; html: string } | null;
  provider: LlmProvider;
  semanticReview: boolean;
  signal: AbortSignal;
  limits: PipelineLimits;
  hooks: PipelineHooks;
}

export interface PipelineResult {
  plan: ProjectPlan;
  planMessage: MessageView;
  html: string;
  qa: QaOutcome;
}

interface RawCandidate {
  candidate: string;
  extracted: boolean;
  /** finish_reason was "length", or the candidate has no closing </html> tag. */
  truncated: boolean;
}

function describeError(error: unknown): string {
  if (error instanceof QaFailureError) return "neve 验收未通过";
  if (error instanceof PipelineError) return error.message;
  if (error instanceof LlmError) return error.message;
  return "运行失败";
}

function fallbackTitle(userPrompt: string): string {
  const normalized = userPrompt.trim().replace(/\s+/g, " ");
  return normalized.slice(0, 40) || "未命名应用";
}

function countLines(text: string): number {
  let lines = 1;
  for (let index = 0; index < text.length; index += 1) {
    if (text.charCodeAt(index) === 10) lines += 1;
  }
  return lines;
}

function rulesToQaIssues(issues: ReturnType<typeof validateHtmlCandidate>): QaIssue[] {
  return issues.map((issue) => ({
    severity: issue.severity,
    title: issue.title,
    detail: issue.detail,
    source: "rules",
  }));
}

function reviewToQaIssues(review: QaReview): QaIssue[] {
  return review.issues.map((issue) => ({
    severity: issue.severity,
    title: issue.title,
    detail: issue.detail,
    requirement: issue.requirement,
    source: "review",
  }));
}

/**
 * The explicit, testable bili -> william -> neve pipeline. It persists nothing
 * except through onPlan and hooks.emit; the caller owns run/version transactions.
 */
export async function runAgentPipeline(input: PipelineInput): Promise<PipelineResult> {
  const { provider, hooks, signal } = input;

  const assertNotAborted = (): void => {
    if (signal.aborted) {
      throw new LlmError("生成已取消", { code: "aborted", retryable: false });
    }
  };

  async function runStep<T>(
    step: { stepId: string; agent: "bili" | "william" | "neve"; label: string; attempt?: number },
    work: () => Promise<T>,
  ): Promise<T> {
    assertNotAborted();
    hooks.emit({
      type: "step",
      stepId: step.stepId,
      agent: step.agent,
      label: step.label,
      status: "running",
      attempt: step.attempt,
    });
    try {
      const result = await work();
      hooks.emit({
        type: "step",
        stepId: step.stepId,
        agent: step.agent,
        label: step.label,
        status: "done",
        attempt: step.attempt,
      });
      return result;
    } catch (error) {
      hooks.emit({
        type: "step",
        stepId: step.stepId,
        agent: step.agent,
        label: step.label,
        status: "error",
        attempt: step.attempt,
        detail: describeError(error),
      });
      throw error;
    }
  }

  async function callJson<T>(
    task: JsonTask,
    messages: LlmMessage[],
    schema: ZodType<T>,
    invalidMessage: string,
  ): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      assertNotAborted();
      try {
        const raw = await provider.generateJson(task, messages, {
          signal,
          timeoutMs: input.limits.jsonTimeoutMs,
          maxOutputTokens: task === "plan" ? 1_500 : 2_000,
        });
        const parsed = schema.safeParse(raw);
        if (parsed.success) return parsed.data;
        lastError = new PipelineError(invalidMessage, `${task}-invalid`);
      } catch (error) {
        if (signal.aborted) throw error;
        // Provider already handles transport retries; do not multiply them here.
        if (error instanceof LlmError) throw error;
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new PipelineError(invalidMessage, `${task}-invalid`);
  }

  const planStep = { stepId: "plan", agent: "bili" as const, label: "拆解需求" };
  const plan = await runStep(planStep, async () => {
    const rawPlan = await callJson(
      "plan",
      buildPlanMessages({
        userPrompt: input.userPrompt,
        brief: input.brief,
        currentVersion: input.currentVersion
          ? { number: input.currentVersion.number, summary: input.currentVersion.summary }
          : null,
      }),
      projectPlanSchema,
      "bili 的方案格式不符合要求",
    );

    const normalizedPlan: ProjectPlan = input.brief
      ? rawPlan
      : {
          ...rawPlan,
          title: rawPlan.title ?? fallbackTitle(input.userPrompt),
        };

    assertNotAborted();
    const message = await hooks.onPlan(normalizedPlan);
    hooks.emit({ type: "plan", messageId: message.id, plan: normalizedPlan });
    hooks.emit({ type: "message", message });
    return { plan: normalizedPlan, message };
  });

  async function buildCandidate(attempt: number, repair?: RawCandidate & { issues: QaIssue[] }): Promise<RawCandidate> {
    return runStep(
      {
        stepId: `build-${attempt}`,
        agent: "william",
        label: attempt === 1 ? "编写应用" : "修复问题",
        attempt,
      },
      async () => {
        const messages = buildBuildMessages({
          userPrompt: input.userPrompt,
          plan: plan.plan,
          currentVersion: attempt === 1 ? input.currentVersion : null,
          repair: repair
            ? {
                candidateHtml: repair.candidate,
                issues: repair.issues,
                attempt,
                truncated: repair.truncated,
              }
            : undefined,
        });

        let chars = 0;
        let lines = 1;
        let lastEmittedChars = 0;
        let lastEmittedAt = 0;
        let finishReason: string | null = null;

        const emitProgress = (): void => {
          hooks.emit({
            type: "build.progress",
            agent: "william",
            attempt,
            chars,
            lines,
          });
          lastEmittedChars = chars;
          lastEmittedAt = Date.now();
        };

        const streamed = await provider.streamText(messages, {
          signal,
          timeoutMs: input.limits.buildTimeoutMs,
          maxOutputTokens: input.limits.maxOutputTokens,
          onFinish: (info) => {
            finishReason = info.finishReason;
          },
          onDelta: (delta) => {
            chars += delta.length;
            for (let index = 0; index < delta.length; index += 1) {
              if (delta.charCodeAt(index) === 10) lines += 1;
            }
            if (Date.now() - lastEmittedAt >= 250 || chars - lastEmittedChars >= 1500) {
              emitProgress();
            }
          },
        });

        chars = streamed.length;
        lines = countLines(streamed);
        emitProgress();
        const extracted = extractHtmlDocument(streamed);
        const candidate = extracted ?? streamed;
        const truncated = finishReason === "length" || !/<\/html>/i.test(candidate);
        return { candidate, extracted: extracted !== null, truncated };
      },
    );
  }

  async function reviewCandidate(candidate: RawCandidate, attempt: number): Promise<QaOutcome> {
    return runStep(
      {
        stepId: `review-${attempt}`,
        agent: "neve",
        label: attempt === 1 ? "验收应用" : "复验修复",
        attempt,
      },
      async () => {
        const ruleIssues = rulesToQaIssues(
          validateHtmlCandidate(candidate.candidate, {
            maxChars: input.limits.maxHtmlChars,
            dataKeys: plan.plan.dataKeys,
          }),
        );

        const ruleHasBlocking = ruleIssues.some((issue) => issue.severity === "blocking");
        let semanticReview: QaReview | null = null;
        let semanticChecked = false;

        if (!ruleHasBlocking && input.semanticReview) {
          semanticChecked = true;
          semanticReview = await callJson(
            "review",
            buildReviewMessages({
              userPrompt: input.userPrompt,
              plan: plan.plan,
              html: candidate.candidate,
            }),
            qaReviewSchema,
            "neve 的复核结果格式不符合要求",
          );
        }

        const semanticIssues = semanticReview ? reviewToQaIssues(semanticReview) : [];
        const issues = [...ruleIssues, ...semanticIssues];
        const hasBlocking = issues.some((issue) => issue.severity === "blocking");
        const outcome: QaOutcome = {
          verdict: hasBlocking ? "fix" : "pass",
          issues,
          attempts: attempt,
          repaired: attempt > 1,
          semanticChecked,
          summary: semanticReview?.summary,
        };
        hooks.emit({ type: "qa", attempt, outcome });
        return outcome;
      },
    );
  }

  let candidate = await buildCandidate(1);
  let qa = await reviewCandidate(candidate, 1);

  if (qa.verdict === "fix") {
    const repair = await buildCandidate(2, {
      candidate: candidate.candidate,
      extracted: candidate.extracted,
      issues: qa.issues,
      truncated: candidate.truncated,
    });
    const repairedQa = await reviewCandidate(repair, 2);
    if (repairedQa.verdict === "fix") {
      throw new QaFailureError("neve 在修复后仍未通过验收", { ...repairedQa, repaired: true }, repair.truncated);
    }
    candidate = repair;
    qa = { ...repairedQa, repaired: true };
  }

  if (!candidate.extracted) {
    throw new PipelineError("william 的输出不是完整 HTML 文档", "invalid-html");
  }

  return {
    plan: plan.plan,
    planMessage: plan.message,
    html: candidate.candidate,
    qa,
  };
}
