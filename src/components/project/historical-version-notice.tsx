"use client";

import { History, Loader2, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PromptOutcome } from "./use-project-session";

interface HistoricalVersionNoticeProps {
  viewingVersionId: string;
  viewingVersionNumber: number;
  currentVersionId: string;
  currentVersionNumber: number;
  onViewVersion: (versionId: string) => Promise<PromptOutcome>;
  onRestoreVersion: (versionId: string) => Promise<PromptOutcome>;
}

export function HistoricalVersionNotice({
  viewingVersionId,
  viewingVersionNumber,
  currentVersionId,
  currentVersionNumber,
  onViewVersion,
  onRestoreVersion,
}: HistoricalVersionNoticeProps) {
  const [pendingAction, setPendingAction] = useState<"return" | "restore" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = pendingAction !== null;

  async function returnToCurrent() {
    if (busy) return;
    setPendingAction("return");
    setError(null);
    const result = await onViewVersion(currentVersionId);
    setPendingAction(null);
    if (!result.ok) setError(result.error);
  }

  async function restoreViewed() {
    if (busy) return;
    setPendingAction("restore");
    setError(null);
    const result = await onRestoreVersion(viewingVersionId);
    setPendingAction(null);
    if (!result.ok) setError(result.error);
  }

  return (
    <section
      aria-label="正在查看历史版本"
      className="mx-4 mt-3 shrink-0 rounded-2xl border border-honey-soft bg-honey-soft/45 p-3 sm:mx-6 sm:p-3.5"
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-paper-strong text-honey-deep">
          <History className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] leading-relaxed text-ink">
            正在查看 <span className="font-medium text-honey-deep">Version {viewingVersionNumber}</span>
            ，当前版本是 Version {currentVersionNumber}。继续对话已暂停。
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void returnToCurrent()}
              disabled={busy}
            >
              {pendingAction === "return" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              返回当前版本
            </Button>
            <Button
              type="button"
              variant="ink"
              size="sm"
              onClick={() => void restoreViewed()}
              disabled={busy}
            >
              {pendingAction === "restore" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              恢复为当前版本
            </Button>
          </div>
          {error ? (
            <p role="alert" className="mt-2 text-[12px] leading-relaxed text-danger">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
