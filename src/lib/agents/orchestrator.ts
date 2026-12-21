import type { ZodType } from "zod";
import type {
  MessageView,
  ProjectFiles,
  QaIssue,
  QaOutcome,
  RunEvent,
  StackId,
} from "@/lib/types";
import { compileProject, type CompileProjectResult } from "./project-compiler";
import {
  formatProjectFiles,
  mergeProjectFiles,
  parseGeneratedFiles,
  prepareGeneratedFiles,
  type ProjectIssue,
} from "./project-files";
import { buildBuildMessages, buildPlanMessages, buildReviewMessages } from "./prompts";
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
  maxProjectChars: number;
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
  stack: StackId;
  brief: ProjectPlan | null;
  currentVersion: {
    number: number;
    summary: string;
    files: ProjectFiles | null;
  } | null;
  provider: LlmProvider;
  semanticReview: boolean;
  signal: AbortSignal;
  limits: PipelineLimits;
  hooks: PipelineHooks;
}

export interface PipelineResult {
  plan: ProjectPlan;
  planMessage: MessageView;
  files: ProjectFiles;
  html: string;
  qa: QaOutcome;
}

interface RawCandidate {
  /** Raw model output, kept so malformed candidates can be repaired. */
  output: string;
  /** Normalized editable source files; null when nothing parseable was produced. */
  files: ProjectFiles | null;
  /** Parse and deterministic validation issues. */
  issues: ProjectIssue[];
  /** finish_reason was "length" or a file block was left open. */
  truncated: boolean;
}

interface ReviewedCandidate {
  qa: QaOutcome;
  /** Compiled preview HTML, present only when compilation succeeded. */
  html: string | null;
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

function rulesToQaIssues(issues: ProjectIssue[]): QaIssue[] {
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

function isSemanticFormatFailure(error: unknown): boolean {
  return (
    (error instanceof PipelineError && error.code === "review-invalid") ||
    (error instanceof LlmError &&
      (error.code === "invalid-json" || error.code === "empty-response"))
  );
}

function repairOutput(candidate: RawCandidate): string {
  if (candidate.files && Object.keys(candidate.files).length > 0) {
    return formatProjectFiles(candidate.files);
  }
  return candidate.output;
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
          maxOutputTokens: task === "plan" ? 1_500 : 3_000,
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
        stack: input.stack,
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

  async function buildCandidate(
    attempt: number,
    repair?: { candidate: RawCandidate; issues: QaIssue[] },
  ): Promise<RawCandidate> {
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
          stack: input.stack,
          plan: plan.plan,
          currentVersion: attempt === 1 ? input.currentVersion : null,
          repair: repair
            ? {
                candidateOutput: repairOutput(repair.candidate),
                issues: repair.issues,
                attempt,
                truncated: repair.candidate.truncated,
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

        const parsed = parseGeneratedFiles(streamed);
        const prepared = prepareGeneratedFiles(
          parsed.files,
          {
            maxChars: input.limits.maxProjectChars,
            dataKeys: plan.plan.dataKeys,
          },
          input.stack,
        );
        const files = Object.keys(prepared.files).length > 0 ? prepared.files : null;
        return {
          output: streamed,
          files,
          issues: [...parsed.issues, ...prepared.issues],
          truncated: finishReason === "length" || parsed.truncated,
        };
      },
    );
  }

  async function reviewCandidate(candidate: RawCandidate, attempt: number): Promise<ReviewedCandidate> {
    return runStep(
      {
        stepId: `review-${attempt}`,
        agent: "neve",
        label: attempt === 1 ? "验收应用" : "复验修复",
        attempt,
      },
      async () => {
        const ruleIssues = rulesToQaIssues(candidate.issues);
        let compiled: CompileProjectResult | null = null;

        if (candidate.files && Object.keys(candidate.files).length > 0) {
          compiled = await compileProject({
            files: mergeProjectFiles(candidate.files, input.stack),
            stack: input.stack,
            title: plan.plan.title ?? "Generated App",
          });
        }

        const compileIssues = compiled && !compiled.ok ? rulesToQaIssues(compiled.issues) : [];
        const allRuleIssues = [...ruleIssues, ...compileIssues];
        const ruleHasBlocking = allRuleIssues.some((issue) => issue.severity === "blocking");
        let semanticReview: QaReview | null = null;
        let semanticChecked = false;

        if (!ruleHasBlocking && input.semanticReview && candidate.files) {
          try {
            semanticReview = await callJson(
              "review",
              buildReviewMessages({
                userPrompt: input.userPrompt,
                stack: input.stack,
                plan: plan.plan,
                files: mergeProjectFiles(candidate.files, input.stack),
              }),
              qaReviewSchema,
              "neve 的复核结果格式不符合要求",
            );
            semanticChecked = true;
          } catch (error) {
            // Semantic review is an optional second layer. A reviewer format
            // failure must not discard a project that passed deterministic
            // rules and compilation; expose a visible warning instead.
            if (!isSemanticFormatFailure(error)) throw error;
            allRuleIssues.push({
              severity: "nit",
              title: "neve 语义复核未完成",
              detail:
                "neve 的复核结果格式异常，本次仅使用确定性规则与编译检查。版本已经通过编译检查，可继续迭代或重新生成以获得完整语义复核。",
              source: "review",
            });
          }
        }

        const semanticIssues = semanticReview ? reviewToQaIssues(semanticReview) : [];
        const issues = [...allRuleIssues, ...semanticIssues];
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
        return {
          qa: outcome,
          html: compiled?.ok ? compiled.preview.html : null,
        };
      },
    );
  }

  let candidate = await buildCandidate(1);
  let reviewed = await reviewCandidate(candidate, 1);

  if (reviewed.qa.verdict === "fix") {
    const repair = await buildCandidate(2, {
      candidate,
      issues: reviewed.qa.issues,
    });
    const repaired = await reviewCandidate(repair, 2);
    if (repaired.qa.verdict === "fix") {
      throw new QaFailureError(
        "neve 在修复后仍未通过验收",
        { ...repaired.qa, repaired: true },
        repair.truncated,
      );
    }
    candidate = repair;
    reviewed = repaired;
  }

  if (!candidate.files || !reviewed.html) {
    throw new PipelineError("william 没有生成可编译的 React 工程", "invalid-project");
  }

  return {
    plan: plan.plan,
    planMessage: plan.message,
    files: mergeProjectFiles(candidate.files, input.stack),
    html: reviewed.html,
    qa: reviewed.qa,
  };
}
