"use client";

import {
  Code,
  Monitor,
  Play,
  RotateCw,
  Smartphone,
  Terminal,
  Trash2,
} from "lucide-react";
import { useCallback, useState, type ReactNode } from "react";
import type { PreviewLogEntry } from "@/lib/preview-bridge";
import type { StackId, VersionMeta, VersionView } from "@/lib/types";
import { cn } from "@/lib/cn";
import { CodeView } from "./code-view";
import { PreviewFrame } from "./preview-frame";
import type { PromptOutcome } from "./use-project-session";
import { VersionHistory } from "./version-history";

interface PreviewPanelProps {
  id?: string;
  version: VersionView | null;
  versions: VersionMeta[];
  currentVersionId: string | null;
  projectId: string;
  stack: StackId;
  onViewVersion: (versionId: string) => Promise<PromptOutcome>;
  onRestoreVersion: (versionId: string) => Promise<PromptOutcome>;
  className?: string;
}

function ToolButton({
  label,
  onClick,
  pressed,
  expanded,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-35",
        pressed
          ? "bg-ink text-paper hover:bg-night-2"
          : "text-ink-soft hover:bg-fog hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function formatLogTime(at: number): string {
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Shanghai",
  }).format(new Date(at));
}

export function PreviewPanel({
  id,
  version,
  versions,
  currentVersionId,
  projectId,
  stack,
  onViewVersion,
  onRestoreVersion,
  className,
}: PreviewPanelProps) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const versionId = version?.id ?? null;
  // Logs are scoped to the version that produced them, without an effect that
  // clears state on version changes.
  const [logState, setLogState] = useState<{
    versionId: string | null;
    entries: PreviewLogEntry[];
  }>({ versionId: null, entries: [] });
  const logs = logState.versionId === versionId ? logState.entries : [];

  const handleLog = useCallback(
    (entry: PreviewLogEntry) => {
      setLogState((previous) => {
        const base = previous.versionId === versionId ? previous.entries : [];
        return { versionId, entries: [...base.slice(-199), entry] };
      });
    },
    [versionId],
  );

  const hasVersion = version !== null;
  const errorCount = logs.filter((entry) => entry.level === "error").length;
  const displayMode = showCode ? "code" : "preview";

  return (
    <section
      id={id}
      aria-label="应用预览"
      className={cn("min-h-0 min-w-0 flex-1 flex-col bg-paper-strong", className)}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-paper-strong/90 px-3 py-2.5 backdrop-blur-sm sm:px-4">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            {showCode ? "Code" : "Preview"}
          </span>
          {version ? (
            <VersionHistory
              versions={versions}
              currentVersionId={currentVersionId}
              viewingVersionId={version.id}
              onViewVersion={onViewVersion}
              onRestoreVersion={onRestoreVersion}
            />
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {!showCode ? (
            <>
              <div
                role="group"
                aria-label="预览设备"
                className="flex items-center gap-0.5 rounded-full border border-line bg-paper p-1"
              >
                <ToolButton
                  label="桌面预览"
                  pressed={device === "desktop"}
                  disabled={!hasVersion}
                  onClick={() => setDevice("desktop")}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                </ToolButton>
                <ToolButton
                  label="手机预览"
                  pressed={device === "mobile"}
                  disabled={!hasVersion}
                  onClick={() => setDevice("mobile")}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                </ToolButton>
              </div>

              <ToolButton
                label="刷新预览"
                disabled={!hasVersion}
                onClick={() => setReloadKey((value) => value + 1)}
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              </ToolButton>
            </>
          ) : null}

          <button
            type="button"
            title={showCode ? "返回预览" : "查看代码"}
            aria-label={showCode ? "返回预览" : "查看代码"}
            aria-pressed={showCode}
            disabled={!hasVersion}
            onClick={() => setShowCode((value) => !value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-35",
              showCode
                ? "bg-ink text-paper"
                : "text-ink-soft hover:bg-fog hover:text-ink",
            )}
          >
            <Code className="h-3.5 w-3.5" aria-hidden="true" />
            代码
          </button>

          <button
            type="button"
            title="控制台"
            aria-label="打开或关闭控制台"
            aria-expanded={consoleOpen}
            aria-controls="preview-console"
            onClick={() => setConsoleOpen((value) => !value)}
            className={cn(
              "relative inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-colors",
              consoleOpen
                ? "bg-ink text-paper"
                : "text-ink-soft hover:bg-fog hover:text-ink",
            )}
          >
            <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            控制台
            {logs.length > 0 ? (
              <span
                className={cn(
                  "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px]",
                  errorCount > 0
                    ? "bg-ember-soft text-danger"
                    : "bg-honey-soft text-honey-deep",
                )}
              >
                {logs.length > 99 ? "99+" : logs.length}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      <div
        className={cn(
          "min-h-0 flex-1 overflow-hidden p-3 sm:p-4",
          showCode ? "bg-paper-strong" : "bg-sand/45",
        )}
        data-mode={displayMode}
      >
        {version ? (
          showCode ? (
            <CodeView
              key={version.id}
              files={version.files}
              html={version.html}
              versionNumber={version.number}
              stack={stack}
            />
          ) : (
            <div
              className={cn(
                "mx-auto h-full overflow-hidden bg-paper-strong shadow-[0_18px_60px_rgba(60,45,25,0.12)]",
                device === "mobile"
                  ? "max-w-[390px] rounded-[30px] border-[6px] border-night"
                  : "w-full rounded-2xl border border-line",
              )}
            >
              <PreviewFrame
                html={version.html}
                storageEndpoint={`/api/projects/${projectId}/kv`}
                title={`应用预览 · v${version.number}`}
                reloadKey={reloadKey}
                onLog={handleLog}
              />
            </div>
          )
        ) : (
          <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-line-strong bg-paper-strong/60">
            <div className="max-w-[300px] px-6 text-center">
              <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-ink">
                <Play className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-4 text-sm font-medium text-ink">预览会在这里出现</p>
              <p className="mt-2 text-[12px] leading-relaxed text-muted">
                当 william 写出第一版并通过 neve 验收后，你就可以直接在这里点击、输入和使用它。
              </p>
            </div>
          </div>
        )}
      </div>

      {consoleOpen ? (
        <section
          id="preview-console"
          aria-label="应用运行时控制台"
          className="flex h-48 shrink-0 flex-col border-t border-line bg-paper-strong sm:h-52"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-2">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
              Console
              <span className="font-sans tracking-normal normal-case text-[11px] text-muted">
                {logs.length} 条
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLogState({ versionId, entries: [] })}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] text-ink-soft transition-colors hover:bg-fog hover:text-ink disabled:pointer-events-none disabled:opacity-35"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              清空
            </button>
          </div>

          {logs.length === 0 ? (
            <div className="flex min-h-0 flex-1 items-center justify-center px-4">
              <p className="text-center text-[12px] leading-relaxed text-muted">
                还没有错误或警告。
                <br />
                应用运行时的报错和未处理异常会出现在这里。
              </p>
            </div>
          ) : (
            <ol
              role="log"
              aria-live="polite"
              aria-label="应用运行日志"
              className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 py-2"
            >
              {logs.map((log) => (
                <li
                  key={log.id}
                  className="flex items-start gap-2 rounded-lg px-2 py-1.5 font-mono text-[11px] leading-relaxed"
                >
                  <span
                    className={cn(
                      "mt-[1px] shrink-0 rounded px-1.5 py-[1px] font-sans text-[10px] font-medium",
                      log.level === "error"
                        ? "bg-ember-soft text-danger"
                        : "bg-honey-soft text-honey-deep",
                    )}
                  >
                    {log.level}
                  </span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap break-words text-ink-soft">
                    {log.message}
                  </span>
                  <time className="mt-[2px] hidden shrink-0 text-[10px] text-muted sm:block">
                    {formatLogTime(log.at)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}
    </section>
  );
}
