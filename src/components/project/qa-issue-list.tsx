import type { QaIssue } from "@/lib/types";
import { cn } from "@/lib/cn";

const severityOrder = { blocking: 0, nit: 1 } as const;

function sourceLabel(source: QaIssue["source"]): string {
  return source === "review" ? "语义复核" : "规则检查";
}

/** Shared rendering for QA details in the live activity, version card, and failure card. */
export function QaIssueList({ issues, className }: { issues: QaIssue[]; className?: string }) {
  if (issues.length === 0) return null;
  const sorted = [...issues].sort(
    (left, right) => severityOrder[left.severity] - severityOrder[right.severity],
  );

  return (
    <ul
      aria-label="neve 复核发现"
      className={cn("mt-2.5 space-y-2 text-left", className)}
    >
      {sorted.map((issue, index) => (
        <li
          key={`${issue.source}-${issue.severity}-${index}-${issue.title}`}
          className="rounded-xl border border-line bg-paper-strong/85 p-2.5"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                issue.severity === "blocking"
                  ? "bg-ember-soft text-danger"
                  : "bg-fog text-muted",
              )}
            >
              {issue.severity === "blocking" ? "阻塞问题" : "建议"}
            </span>
            <span className="rounded-full border border-line bg-paper px-1.5 py-0.5 text-[10px] text-muted">
              {sourceLabel(issue.source)}
            </span>
          </div>
          <p className="mt-1.5 text-[12px] font-medium leading-snug text-ink">{issue.title}</p>
          <p className="mt-1 break-words text-[11px] leading-relaxed text-ink-soft">
            {issue.detail}
          </p>
          {issue.requirement ? (
            <p className="mt-1 break-words text-[10px] leading-relaxed text-muted">
              验收点：{issue.requirement}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
