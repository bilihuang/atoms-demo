"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ChevronDown, Loader2, RotateCcw, X } from "lucide-react";
import { useState } from "react";
import type { VersionMeta } from "@/lib/types";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import type { PromptOutcome } from "./use-project-session";

interface VersionHistoryProps {
  versions: VersionMeta[];
  currentVersionId: string | null;
  viewingVersionId: string | null;
  onViewVersion: (versionId: string) => Promise<PromptOutcome>;
  onRestoreVersion: (versionId: string) => Promise<PromptOutcome>;
}

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Shanghai",
});

function Badge({
  children,
  tone,
}: {
  children: string;
  tone: "current" | "viewing";
}) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-medium",
        tone === "current"
          ? "bg-moss-soft text-moss"
          : "bg-honey-soft text-honey-deep",
      )}
    >
      {children}
    </span>
  );
}

/**
 * Version history for the current project. A restore creates a fresh version
 * snapshot from the chosen historical HTML, so `currentVersionId` always points
 * at the newest version and later iterations keep a linear history.
 */
export function VersionHistory({
  versions,
  currentVersionId,
  viewingVersionId,
  onViewVersion,
  onRestoreVersion,
}: VersionHistoryProps) {
  const [open, setOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (versions.length === 0) return null;

  const ordered = [...versions].sort((a, b) => b.number - a.number);
  const displayed =
    versions.find((version) => version.id === viewingVersionId) ??
    versions.find((version) => version.id === currentVersionId) ??
    versions[0];
  const busy = pendingAction !== null;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setError(null);
      setPendingAction(null);
    }
  }

  async function view(versionId: string) {
    if (busy) return;
    setPendingAction(`view:${versionId}`);
    setError(null);
    const result = await onViewVersion(versionId);
    setPendingAction(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
  }

  async function restore(versionId: string) {
    if (busy) return;
    setPendingAction(`restore:${versionId}`);
    setError(null);
    const result = await onRestoreVersion(versionId);
    setPendingAction(null);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          title="版本历史"
          aria-label={`查看版本历史，当前查看 Version ${displayed.number}`}
          className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] text-ink-soft transition-colors hover:border-line-strong hover:text-ink"
        >
          v{displayed.number}
          <ChevronDown className="h-2.5 w-2.5" aria-hidden="true" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-night/45 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-busy={busy}
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[88dvh] w-[min(92vw,500px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[26px] border border-line bg-paper-strong shadow-2xl"
        >
          <div className="flex shrink-0 items-start justify-between gap-4 px-5 pb-3 pt-5 sm:px-6">
            <div>
              <Dialog.Title className="font-display text-3xl leading-none tracking-[-0.02em] text-ink">
                版本历史
              </Dialog.Title>
              <Dialog.Description className="mt-2 max-w-[410px] text-[12px] leading-relaxed text-muted">
                切换正在查看的版本。恢复会以旧版本的内容创建一个新的当前版本，历史版本本身不会被修改。
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="关闭版本历史"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-fog hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {error ? (
            <p
              role="alert"
              className="mx-5 mb-2 shrink-0 rounded-xl bg-ember-soft px-3 py-2 text-[12px] leading-relaxed text-danger sm:mx-6"
            >
              {error}
            </p>
          ) : null}

          <ol className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 pb-5 sm:px-6">
            {ordered.map((version) => {
              const current = version.id === currentVersionId;
              const viewing = version.id === viewingVersionId && !current;
              return (
                <li
                  key={version.id}
                  className={cn(
                    "rounded-2xl border p-3.5",
                    current ? "border-line-strong bg-paper/75" : "border-line bg-paper-strong",
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg leading-none text-ink">
                      Version {version.number}
                    </span>
                    {current ? <Badge tone="current">当前版本</Badge> : null}
                    {viewing ? <Badge tone="viewing">正在查看</Badge> : null}
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    {dateFormatter.format(new Date(version.createdAt))}
                  </p>
                  <p className="mt-2 line-clamp-3 text-[12px] leading-relaxed text-ink-soft">
                    {version.summary}
                  </p>

                  {(!current || viewing) ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {!viewing ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void view(version.id)}
                          disabled={busy}
                        >
                          {pendingAction === `view:${version.id}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : null}
                          查看
                        </Button>
                      ) : null}
                      {!current ? (
                        <Button
                          type="button"
                          variant="ink"
                          size="sm"
                          onClick={() => void restore(version.id)}
                          disabled={busy}
                        >
                          {pendingAction === `restore:${version.id}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          恢复为当前
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
