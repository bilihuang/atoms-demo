"use client";

import { Info, RefreshCw } from "lucide-react";
import { useState } from "react";
import type { PromptOutcome } from "./use-project-session";

export function StreamNotice({
  message,
  onRefresh,
}: {
  message: string;
  onRefresh: () => Promise<PromptOutcome>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await onRefresh();
    setPending(false);
    if (!result.ok) setError(result.error);
  }

  return (
    <div
      role="status"
      className="mb-3 mt-3 flex items-start gap-3 rounded-2xl border border-line bg-fog/70 p-3.5"
    >
      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper-strong text-ink-soft">
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="break-words text-[12px] leading-relaxed text-ink-soft">{message}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={pending}
            className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-paper-strong px-3 py-1.5 text-[11px] font-medium text-ink transition-colors hover:bg-paper disabled:pointer-events-none disabled:opacity-45"
          >
            <RefreshCw className={`h-3 w-3 ${pending ? "animate-spin" : ""}`} aria-hidden="true" />
            {pending ? "正在刷新…" : "刷新状态"}
          </button>
          {error ? (
            <span role="alert" className="text-[11px] text-danger">
              {error}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
