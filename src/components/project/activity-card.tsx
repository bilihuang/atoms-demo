import { Check, Loader2, XCircle } from "lucide-react";
import { TEAM } from "@/lib/agents/team";
import { QaIssueList } from "./qa-issue-list";
import type { ActivityState } from "./use-project-session";

function StepIcon({ status }: { status: "running" | "done" | "error" }) {
  if (status === "running") {
    return <Loader2 className="h-3.5 w-3.5 animate-spin text-ember" aria-hidden="true" />;
  }
  if (status === "error") {
    return <XCircle className="h-3.5 w-3.5 text-danger" aria-hidden="true" />;
  }
  return <Check className="h-3.5 w-3.5 text-moss" aria-hidden="true" />;
}

export function ActivityCard({ activity }: { activity: ActivityState }) {
  const runningStep = [...activity.steps].reverse().find((step) => step.status === "running");
  const blockingCount =
    activity.qa?.outcome.issues.filter((issue) => issue.severity === "blocking").length ?? 0;
  const showProgress =
    runningStep?.agent === "william" &&
    activity.progress !== null &&
    activity.progress.attempt === runningStep.attempt;

  const statusText = runningStep
    ? `${TEAM[runningStep.agent].name} 正在${runningStep.label}`
    : activity.steps.length > 0
      ? "团队正在整理结果"
      : "团队正在连接";

  return (
    <section
      aria-label="团队正在处理"
      aria-busy="true"
      className="mb-3 mt-2 rounded-2xl border border-line bg-paper-strong p-4"
    >
      <p className="sr-only" aria-live="polite">
        {statusText}
      </p>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" aria-hidden="true" />
          Working process
        </div>
        <span className="text-[11px] text-muted">
          {activity.steps.length > 0 ? `${activity.steps.length} 个步骤` : "准备中"}
        </span>
      </div>

      <ol className="mt-3 space-y-2.5" aria-label="运行步骤">
        {activity.steps.length === 0 ? (
          <li className="flex items-center gap-2 text-[12px] text-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-ember" aria-hidden="true" />
            正在连接 bili、william 和 neve…
          </li>
        ) : (
          activity.steps.map((step) => (
            <li key={step.stepId} className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center">
                <StepIcon status={step.status} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] leading-relaxed">
                  <span className="font-medium text-ink">{TEAM[step.agent].name}</span>
                  <span className="ml-1.5 text-muted">{step.label}</span>
                  {step.attempt && step.attempt > 1 ? (
                    <span className="ml-1.5 text-[11px] text-muted">· 第 {step.attempt} 轮</span>
                  ) : null}
                </p>
                {step.status === "error" && step.detail ? (
                  <p className="mt-0.5 break-words text-[11px] leading-relaxed text-danger">
                    {step.detail}
                  </p>
                ) : null}
              </div>
            </li>
          ))
        )}
      </ol>

      {showProgress && activity.progress ? (
        <p className="mt-3 rounded-xl border border-line/80 bg-paper/55 px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
          william 正在写入 React 工程
          <span className="text-muted">
            {" "}
            · 已写入 {activity.progress.lines} 行 / {activity.progress.chars.toLocaleString("zh-CN")} 字符
          </span>
        </p>
      ) : null}

      {activity.qa ? (
        <div>
          <p
            className={
              activity.qa.outcome.verdict === "pass"
                ? "mt-3 text-[11px] leading-relaxed text-moss"
                : "mt-3 text-[11px] leading-relaxed text-danger"
            }
          >
            {activity.qa.outcome.verdict === "pass"
              ? activity.qa.outcome.semanticChecked
                ? "neve 语义复核通过。"
                : "neve 规则与编译检查通过。"
              : blockingCount > 0
                ? `neve 发现 ${blockingCount} 个阻塞问题，交给 william 修复。`
                : "neve 提出了修改意见，交给 william 处理。"}
          </p>
          <QaIssueList issues={activity.qa.outcome.issues} />
        </div>
      ) : null}
    </section>
  );
}
