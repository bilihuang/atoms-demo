"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { useState } from "react";
import type { RunSummary } from "@/lib/types";
import type { PromptOutcome } from "./use-project-session";
import { QaIssueList } from "./qa-issue-list";
import { Button } from "@/components/ui/button";

export function RunErrorCard({
  run,
  onRetry,
}: {
  run: RunSummary;
  onRetry: () => Promise<PromptOutcome>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = run.status === "cancelled" ? "这次生成已停止" : "这次生成没有完成";
  const detail =
    run.status === "cancelled"
      ? "你的消息和上一版应用都还在，可以重新开始。"
      : run.error || "模型或服务暂时不可用，请稍后重试。";

  async function retry() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await onRetry();
    if (!result.ok) {
      setPending(false);
      setError(result.error);
    }
  }

  return (
    <div role="alert" className="mb-3 mt-3 rounded-2xl border border-ember/20 bg-ember-soft/55 p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ember-soft text-danger">
          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{title}</p>
          <p className="mt-1 break-words text-[12px] leading-relaxed text-ink-soft">{detail}</p>
          {run.qa && run.qa.issues.length > 0 ? (
            <div className="mt-3">
              <p className="text-[11px] font-medium text-ink">neve 发现的问题</p>
              <QaIssueList issues={run.qa.issues} />
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                william 已自动修复 {Math.max(0, run.qa.attempts - 1)} 轮；系统最多自动修复 1 轮，避免无限循环和成本失控。确认问题后可以再次尝试。
              </p>
            </div>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="ink" onClick={() => void retry()} disabled={pending}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {pending ? "正在重试…" : "重新尝试"}
            </Button>
            {error ? (
              <span role="alert" className="text-[12px] text-danger">
                {error}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
