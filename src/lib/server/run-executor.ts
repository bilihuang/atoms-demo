import { getConfig } from "@/lib/env";
import { createLlmProvider } from "@/lib/agents/provider-factory";
import { LlmError } from "@/lib/agents/gateway";
import {
  PipelineError,
  QaFailureError,
  runAgentPipeline,
} from "@/lib/agents/orchestrator";
import type { RunEvent } from "@/lib/types";
import { AppError } from "./errors";
import {
  completeRunWithVersion,
  finishRun,
  getRunContext,
  persistPlanForRun,
} from "./runs";

export interface ExecuteRunInput {
  workspaceId: string;
  runId: string;
  signal: AbortSignal;
  emit: (event: RunEvent) => void;
}

interface RunFailure {
  status: "failed" | "cancelled";
  message: string;
  code: string;
  unexpected: boolean;
}

/** User-facing summary for a QA failure; tests pin down the auto-repair and truncation wording. */
export function formatQaFailureMessage(error: QaFailureError, hasPreviousVersion: boolean): string {
  const titles = error.qa.issues
    .filter((issue) => issue.severity === "blocking")
    .slice(0, 3)
    .map((issue) => issue.title)
    .join("、");
  const repairs = Math.max(0, error.qa.attempts - 1);
  const repairNote = repairs > 0 ? `william 自动修复 ${repairs} 次后，` : "";
  const truncatedNote = error.truncated ? "（模型输出被 token 上限截断）" : "";
  const keepNote = hasPreviousVersion ? "已保留上一版本。" : "尚未生成可交付版本。";
  return titles
    ? `${repairNote}未通过 neve 验收：${titles}${truncatedNote}。${keepNote}`
    : `${repairNote}未通过 neve 验收${truncatedNote}。${keepNote}`;
}

function classifyFailure(
  error: unknown,
  signal: AbortSignal,
  hasPreviousVersion: boolean,
): RunFailure {
  if (
    signal.aborted ||
    (error instanceof LlmError && error.code === "aborted")
  ) {
    return { status: "cancelled", message: "生成已停止。", code: "cancelled", unexpected: false };
  }
  if (error instanceof QaFailureError) {
    return {
      status: "failed",
      message: formatQaFailureMessage(error, hasPreviousVersion),
      code: error.code,
      unexpected: false,
    };
  }
  if (error instanceof LlmError) {
    return { status: "failed", message: error.message, code: error.code, unexpected: false };
  }
  if (error instanceof PipelineError) {
    return { status: "failed", message: error.message, code: error.code, unexpected: false };
  }
  if (error instanceof AppError) {
    return { status: "failed", message: error.message, code: error.code, unexpected: false };
  }
  return {
    status: "failed",
    message: "生成失败，请稍后重试。",
    code: "internal-error",
    unexpected: true,
  };
}

/**
 * Executes one claimed run and emits SSE-ready events. It converts every
 * failure into a terminal run state; only a final version transaction can
 * mark a run succeeded.
 */
export async function executeRun(input: ExecuteRunInput): Promise<void> {
  const { workspaceId, runId, signal, emit } = input;
  emit({ type: "run.started", runId });

  let hasPreviousVersion = false;
  try {
    const config = getConfig();
    const context = await getRunContext({ workspaceId, runId });
    const provider = createLlmProvider(config, context.project.stack);
    hasPreviousVersion = context.currentVersion !== null;

    if (signal.aborted) {
      throw new LlmError("生成已取消", { code: "aborted", retryable: false });
    }

    const result = await runAgentPipeline({
      userPrompt: context.userPrompt,
      stack: context.project.stack,
      brief: context.project.brief,
      currentVersion: context.currentVersion,
      provider,
      semanticReview: config.llm.semanticReview,
      signal,
      limits: {
        maxProjectChars: config.limits.maxProjectChars,
        maxOutputTokens: config.llm.maxOutputTokens,
        jsonTimeoutMs: config.llm.jsonTimeoutMs,
        buildTimeoutMs: config.llm.buildTimeoutMs,
      },
      hooks: {
        emit,
        onPlan: (plan) => persistPlanForRun({ workspaceId, runId, plan }),
      },
    });

    if (signal.aborted) {
      throw new LlmError("生成已取消", { code: "aborted", retryable: false });
    }

    const completed = await completeRunWithVersion({
      workspaceId,
      runId,
      html: result.html,
      files: result.files,
      plan: result.plan,
      qa: result.qa,
    });

    emit({ type: "message", message: completed.message });
    emit({
      type: "version",
      version: completed.version,
      html: result.html,
      files: result.files,
      messageId: completed.message.id,
    });
    emit({
      type: "run.completed",
      runId,
      versionId: completed.version.id,
      versionNumber: completed.version.number,
      messageId: completed.message.id,
    });
  } catch (error) {
    const failure = classifyFailure(error, signal, hasPreviousVersion);
    const qa = error instanceof QaFailureError ? error.qa : null;
    try {
      await finishRun({
        workspaceId,
        runId,
        status: failure.status,
        error: failure.status === "failed" ? failure.message : null,
        qa,
      });
    } catch (secondary) {
      console.error("[atoms-demo] failed to persist run terminal state", {
        runId,
        name: secondary instanceof Error ? secondary.name : "unknown",
      });
    }

    if (failure.unexpected) {
      console.error("[atoms-demo] unexpected run failure", {
        runId,
        name: error instanceof Error ? error.name : "unknown",
        message: error instanceof Error ? error.message : "unknown",
      });
    }

    emit({
      type: "run.failed",
      runId,
      status: failure.status,
      message: failure.message,
      code: failure.code,
      qa,
    });
  }
}
