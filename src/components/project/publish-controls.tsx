"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check, Copy, ExternalLink, Globe, Loader2, X } from "lucide-react";
import { useState } from "react";
import type { PublicationView, VersionView } from "@/lib/types";
import type { PromptOutcome } from "./use-project-session";
import { Button } from "@/components/ui/button";

interface PublishControlsProps {
  currentVersion: VersionView | null;
  publication: PublicationView | null;
  onPublish: () => Promise<PromptOutcome>;
}

export function PublishControls({ currentVersion, publication, onPublish }: PublishControlsProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  const publicationCurrent =
    publication !== null &&
    currentVersion !== null &&
    publication.versionId === currentVersion.id;
  const publicationOutdated =
    publication !== null && currentVersion !== null && publication.versionId !== currentVersion.id;

  let statusLabel: string | null = null;
  if (currentVersion) {
    if (!publication) statusLabel = "未发布";
    else if (publicationOutdated) statusLabel = `已发布 v${publication.versionNumber} · 有更新`;
    else statusLabel = `已发布 v${publication.versionNumber}`;
  }

  // Only rendered inside the client-opened dialog, so reading the browser origin here
  // cannot cause a hydration mismatch.
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const shareUrl = publication ? `${origin}/s/${publication.slug}` : null;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setError(null);
      setCopyState("idle");
    }
  }

  async function publish() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await onPublish();
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setCopyState("idle");
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  const triggerLabel = !publication ? "发布" : publicationOutdated ? "更新发布" : "分享";

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {statusLabel ? (
        <span
          className={
            publicationOutdated
              ? "inline-flex items-center gap-1.5 rounded-full border border-honey-soft bg-honey-soft/70 px-2.5 py-1 text-[11px] font-medium text-honey-deep"
              : publication
                ? "inline-flex items-center gap-1.5 rounded-full border border-moss-soft bg-moss-soft/70 px-2.5 py-1 text-[11px] font-medium text-moss"
                : "inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-1 text-[11px] text-muted"
          }
        >
          <span
            className={
              publicationOutdated
                ? "h-1.5 w-1.5 rounded-full bg-honey"
                : publication
                  ? "h-1.5 w-1.5 rounded-full bg-online"
                  : "h-1.5 w-1.5 rounded-full bg-line-strong"
            }
            aria-hidden="true"
          />
          {statusLabel}
        </span>
      ) : null}

      <Dialog.Root open={open} onOpenChange={handleOpenChange}>
        <Dialog.Trigger asChild>
          <Button
            variant="ink"
            size="sm"
            disabled={!currentVersion}
            title={currentVersion ? "发布这个应用" : "先生成一版应用再发布"}
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            {triggerLabel}
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-night/45 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(92vw,460px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[26px] border border-line bg-paper-strong p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Dialog.Title className="font-display text-3xl leading-none tracking-[-0.02em] text-ink">
                  发布应用
                </Dialog.Title>
                <Dialog.Description className="mt-2 text-[12px] leading-relaxed text-muted">
                  生成一个公开链接，任何拿到链接的人都可以直接打开并使用这个应用，不需要账号。
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="关闭发布对话框"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-fog hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>

            {currentVersion ? (
              <div className="mt-5 rounded-2xl border border-line bg-paper/45 px-4 py-3">
                <p className="text-[11px] uppercase tracking-[0.14em] text-muted">即将发布</p>
                <p className="mt-1 text-sm font-medium text-ink">Version {currentVersion.number}</p>
                {publication ? (
                  <p className="mt-1 text-[12px] leading-relaxed text-muted">
                    公开链接当前指向 v{publication.versionNumber}
                    {publicationOutdated
                      ? `；重新发布后会切换到 v${currentVersion.number}。`
                      : "，已经是最新版本。"}
                  </p>
                ) : (
                  <p className="mt-1 text-[12px] leading-relaxed text-muted">
                    这个链接会绑定当前项目，之后继续迭代时可以更新同一个链接。
                  </p>
                )}
              </div>
            ) : null}

            {publication ? (
              <div className="mt-4">
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                  公开链接
                </p>
                <div className="mt-2 flex items-center gap-2 rounded-2xl border border-line bg-paper px-3 py-2.5">
                  <code
                    aria-label="公开链接"
                    className="min-w-0 flex-1 select-all break-all font-mono text-[11px] leading-relaxed text-ink-soft"
                  >
                    {shareUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyLink()}
                    aria-label="复制公开链接"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-strong text-ink-soft transition-colors hover:bg-fog hover:text-ink"
                  >
                    {copyState === "copied" ? (
                      <Check className="h-3.5 w-3.5 text-moss" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span role="status" aria-live="polite" className="text-[11px] text-muted">
                    {copyState === "copied"
                      ? "链接已复制"
                      : copyState === "failed"
                        ? "复制失败，请手动选择链接复制"
                        : "这是一个不公开列出、但持有链接即可访问的分享页。"}
                  </span>
                  <a
                    href={`/s/${publication.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-ink underline-offset-4 hover:underline"
                  >
                    打开公开页
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-[12px] leading-relaxed text-muted">
                发布后，链接会出现在这里。你可以随时继续修改项目，再回来更新这个链接。
              </p>
            )}

            {error ? (
              <p role="alert" className="mt-4 rounded-xl bg-ember-soft px-3 py-2 text-[12px] leading-relaxed text-danger">
                {error}
              </p>
            ) : null}

            <div className="mt-6 flex items-center justify-end gap-2">
              {publicationCurrent ? (
                <span className="mr-auto text-[11px] text-muted">当前公开链接已是最新版本</span>
              ) : null}
              <Button variant="outline" size="sm" onClick={() => handleOpenChange(false)}>
                关闭
              </Button>
              <Button
                variant="ember"
                size="sm"
                onClick={() => void publish()}
                disabled={pending || !currentVersion}
              >
                {pending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {pending
                  ? "正在发布…"
                  : publication
                    ? publicationOutdated
                      ? `更新发布至 v${currentVersion?.number ?? ""}`
                      : "重新发布"
                    : "发布当前版本"}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
