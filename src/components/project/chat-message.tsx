import { Check, CheckCircle2 } from "lucide-react";
import { TEAM } from "@/lib/agents/team";
import type { MessageView } from "@/lib/types";
import { cn } from "@/lib/cn";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { QaIssueList } from "./qa-issue-list";

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(date);
}

function PlanCard({ message }: { message: MessageView }) {
  const plan =
    message.kind === "plan" && message.data && "plan" in message.data
      ? message.data.plan
      : null;
  if (!plan) {
    return <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-ink-soft">{message.content}</p>;
  }

  return (
    <section className="mt-2 overflow-hidden rounded-2xl border border-line bg-paper-strong">
      <div className="flex items-center justify-between gap-3 border-b border-line/75 bg-fog/60 px-4 py-2.5">
        <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
          Plan · 任务简报
        </span>
        <span className="rounded-full border border-line bg-paper-strong px-2 py-0.5 text-[10px] text-ink-soft">
          交给 william
        </span>
      </div>
      <div className="px-4 py-4">
        <p className="text-sm leading-7 text-ink">{plan.summary}</p>

        <ol className="mt-4 space-y-2.5">
          {plan.planSteps.map((step, index) => (
            <li key={`${index}-${step.title}`} className="flex gap-3">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-[10px] font-medium text-paper">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-medium leading-snug text-ink">{step.title}</p>
                {step.detail ? (
                  <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{step.detail}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-4 rounded-xl border border-line/80 bg-paper/55 px-3.5 py-3">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted">
            验收点
          </p>
          <ul className="mt-2 space-y-1.5">
            {plan.acceptance.map((item, index) => (
              <li
                key={`${index}-${item.slice(0, 12)}`}
                className="flex gap-2 text-[12px] leading-relaxed text-ink-soft"
              >
                <Check className="mt-1 h-3 w-3 shrink-0 text-moss" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {plan.dataKeys.length > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.14em] text-muted">数据键</span>
            {plan.dataKeys.map((key) => (
              <code
                key={key}
                className="rounded-md border border-line bg-paper px-1.5 py-0.5 text-[10px] text-ink-soft"
              >
                {key}
              </code>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function VersionCard({
  message,
  currentVersionId,
  viewingVersionId,
}: {
  message: MessageView;
  currentVersionId: string | null;
  viewingVersionId: string | null;
}) {
  const data =
    message.kind === "version" && message.data && "versionId" in message.data
      ? message.data
      : null;
  if (!data) return null;

  const checkLabel = data.qa.semanticChecked ? "语义复核" : "规则与编译检查";
  const qaLabel =
    data.qa.verdict === "pass"
      ? data.qa.repaired
        ? `修复后${checkLabel}通过`
        : `neve ${checkLabel}通过`
      : "验收发现问题";
  const current = currentVersionId === data.versionId;
  const viewing = !current && viewingVersionId === data.versionId;

  return (
    <section className="mt-2 rounded-2xl border border-line bg-paper-strong p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
            Version
          </div>
          <p className="mt-1 font-display text-2xl leading-none tracking-[-0.01em] text-ink">
            Version {data.versionNumber}
          </p>
        </div>
        {current ? (
          <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] text-ink-soft">
            当前版本
          </span>
        ) : viewing ? (
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-medium",
              "bg-honey-soft text-honey-deep",
            )}
          >
            正在查看
          </span>
        ) : null}
      </div>

      <p className="mt-3 text-sm leading-7 text-ink-soft">{data.summary}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span
          title={data.qa.summary}
          className={
            data.qa.verdict === "pass"
              ? "inline-flex items-center gap-1.5 rounded-full bg-moss-soft px-2.5 py-1 text-[11px] font-medium text-moss"
              : "inline-flex items-center gap-1.5 rounded-full bg-ember-soft px-2.5 py-1 text-[11px] font-medium text-danger"
          }
        >
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {qaLabel}
        </span>
        {data.repaired ? (
          <span className="text-[11px] text-muted">经过 1 轮修复</span>
        ) : null}
      </div>
      {data.qa.issues.length > 0 ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-[11px] text-muted underline-offset-4 hover:text-ink hover:underline">
            查看 neve 的复核发现（{data.qa.issues.length}）
          </summary>
          <QaIssueList issues={data.qa.issues} />
        </details>
      ) : null}
    </section>
  );
}

function AssistantMessage({
  message,
  currentVersionId,
  viewingVersionId,
}: {
  message: MessageView;
  currentVersionId: string | null;
  viewingVersionId: string | null;
}) {
  const profile = message.agent ? TEAM[message.agent] : null;
  const hasPlan = message.kind === "plan";
  const hasVersion = message.kind === "version";

  return (
    <article className="flex gap-3 py-3">
      {profile ? (
        <AgentAvatar agent={profile.id} size="sm" className="mt-0.5" />
      ) : (
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fog text-xs text-muted">
          ✦
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[12px] font-semibold text-ink">
            {profile?.name ?? "Atoms Demo"}
          </span>
          <span className="text-[11px] text-muted">{profile?.role ?? "Team"}</span>
          <span className="text-[11px] text-muted">{formatTime(message.createdAt)}</span>
        </div>

        {hasPlan ? (
          <PlanCard message={message} />
        ) : (
          <>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-ink-soft">
              {message.content}
            </p>
            {hasVersion ? (
              <VersionCard
                message={message}
                currentVersionId={currentVersionId}
                viewingVersionId={viewingVersionId}
              />
            ) : null}
          </>
        )}
      </div>
    </article>
  );
}

export function ChatMessage({
  message,
  currentVersionId,
  viewingVersionId,
}: {
  message: MessageView;
  currentVersionId: string | null;
  viewingVersionId: string | null;
}) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end py-3">
        <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-[22px] rounded-br-md bg-ink px-4 py-3 text-sm leading-7 text-paper">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <AssistantMessage
      message={message}
      currentVersionId={currentVersionId}
      viewingVersionId={viewingVersionId}
    />
  );
}
