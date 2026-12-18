"use client";

import { ArrowUp, Loader2, Square } from "lucide-react";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import type { PromptOutcome } from "./use-project-session";
import { Button } from "@/components/ui/button";

interface ComposerProps {
  isBusy: boolean;
  activeRunId: string | null;
  stopping: boolean;
  locked?: boolean;
  lockedMessage?: string;
  maxChars: number;
  onSend: (prompt: string) => Promise<PromptOutcome>;
  onStop: () => Promise<void>;
}

export function Composer({
  isBusy,
  activeRunId,
  stopping,
  locked = false,
  lockedMessage = "正在查看历史版本；返回当前版本或恢复后再继续迭代。",
  maxChars,
  onSend,
  onStop,
}: ComposerProps) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function submit() {
    if (isBusy || sending || locked) return;
    const prompt = draft.trim();
    if (!prompt) {
      setError("写下你想修改的内容吧。");
      textareaRef.current?.focus();
      return;
    }

    setSending(true);
    setError(null);
    try {
      const result = await onSend(prompt);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDraft("");
    } catch {
      setError("网络异常，请稍后重试。");
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      const form = event.currentTarget.form;
      if (form) form.requestSubmit();
    }
  }

  const hint = locked && !isBusy
    ? lockedMessage
    : isBusy
      ? "团队正在工作，完成后再继续修改。"
      : "Enter 发送 · Shift + Enter 换行";

  return (
    <div className="shrink-0 border-t border-line bg-paper-strong/75 px-3 pb-3 pt-3 sm:px-6 sm:pb-4">
      <form
        onSubmit={handleSubmit}
        aria-busy={sending || isBusy}
        className="rounded-[22px] border border-line bg-paper-strong p-3 transition-colors focus-within:border-line-strong"
      >
        <label htmlFor="composer-input" className="sr-only">
          继续描述你想修改的内容
        </label>
        <textarea
          ref={textareaRef}
          id="composer-input"
          rows={2}
          maxLength={maxChars}
          value={draft}
          disabled={isBusy || sending || locked}
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            locked
              ? "正在查看历史版本，暂不能继续修改"
              : isBusy
                ? "团队正在生成，请稍候…"
                : "继续告诉团队要修改什么，例如：把主题改成暖色，并增加分类筛选"
          }
          aria-describedby="composer-hint"
          className="min-h-[52px] w-full resize-none bg-transparent px-1 text-sm leading-7 text-ink placeholder:text-muted focus:outline-none disabled:opacity-60"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span id="composer-hint" className="pl-1 text-[11px] text-muted">
            {hint}
          </span>
          {activeRunId ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10"
              onClick={() => void onStop()}
              disabled={stopping}
            >
              {stopping ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              )}
              {stopping ? "正在停止…" : "停止"}
            </Button>
          ) : (
            <Button
              type="submit"
              variant="ink"
              size="icon"
              className="h-10 w-10"
              aria-label="发送修改"
              disabled={locked || isBusy || sending || draft.trim().length === 0}
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          )}
        </div>
      </form>
      {error ? (
        <p role="alert" className="mt-2 px-1 text-[12px] leading-relaxed text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
