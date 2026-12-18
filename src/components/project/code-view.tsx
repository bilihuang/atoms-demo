"use client";

import { Check, Code, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Read-only source view for one version. Generated HTML is rendered as text,
 * never as markup in the host document.
 */
export function CodeView({ html, versionNumber }: { html: string; versionNumber: number }) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const lines = html.split("\n");
  const lineNumbers = lines.map((_, index) => index + 1).join("\n");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(html);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <section
      aria-label={`Version ${versionNumber} 的 HTML 源代码（只读）`}
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-paper-strong"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Code className="h-3.5 w-3.5 text-ink-soft" aria-hidden="true" />
          <span className="text-xs font-medium text-ink">index.html</span>
          <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] text-muted">
            只读
          </span>
          <span className="text-[11px] text-muted">
            Version {versionNumber} · {html.length.toLocaleString("zh-CN")} 字符
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span role="status" aria-live="polite" className="text-[11px] text-muted">
            {copyState === "copied"
              ? "已复制"
              : copyState === "failed"
                ? "复制失败，请手动选择"
                : ""}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyCode()}
            aria-label="复制完整 HTML 代码"
          >
            {copyState === "copied" ? (
              <Check className="h-3.5 w-3.5 text-moss" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            复制
          </Button>
        </div>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="HTML 代码内容"
        className="min-h-0 flex-1 overflow-auto bg-night p-4 font-mono text-[11px] leading-5 [tab-size:2]"
      >
        <div className="flex min-w-max">
          <pre aria-hidden="true" className="select-none pr-4 text-right text-paper/50">
            {lineNumbers}
          </pre>
          <pre className="text-paper/85">
            <code>{html}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
