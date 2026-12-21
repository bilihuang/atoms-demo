"use client";

import { MessageSquare, Monitor } from "lucide-react";
import { useState } from "react";
import type { ProjectState } from "@/lib/types";
import { cn } from "@/lib/cn";
import { getStackLabel } from "@/lib/stacks";
import { ChatPanel } from "./chat-panel";
import { PreviewPanel } from "./preview-panel";
import { PublishControls } from "./publish-controls";
import { useProjectSession } from "./use-project-session";

interface ProjectWorkspaceProps {
  initialState: ProjectState;
  maxPromptChars: number;
  mockMode: boolean;
}

export function ProjectWorkspace({
  initialState,
  maxPromptChars,
  mockMode,
}: ProjectWorkspaceProps) {
  const session = useProjectSession(initialState.project.id, initialState);
  const [mobileView, setMobileView] = useState<"chat" | "preview">("chat");

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0 flex-col bg-paper lg:h-full">
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-x-4 gap-y-3 border-b border-line bg-paper-strong/80 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
            <span>Project</span>
            <span className="h-1 w-1 rounded-full bg-line-strong" aria-hidden="true" />
            <span>{session.currentVersion ? "持续迭代中" : "等待第一次生成"}</span>
            <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[10px] font-normal tracking-normal text-muted">
              {getStackLabel(session.project.stack)}
            </span>
            {mockMode ? (
              <span className="rounded-full bg-honey-soft px-2 py-0.5 text-[10px] font-normal tracking-normal text-honey-deep">
                Mock 模型
              </span>
            ) : null}
          </div>
          <h1 className="mt-1 truncate font-display text-[28px] leading-tight tracking-[-0.015em] text-ink">
            {session.project.name}
          </h1>
          {session.project.summary ? (
            <p className="mt-1 hidden max-w-[720px] truncate text-[12px] text-muted sm:block">
              {session.project.summary}
            </p>
          ) : null}
        </div>

        <PublishControls
          currentVersion={session.currentVersion}
          publication={session.publication}
          onPublish={session.publish}
        />
      </header>

      <div className="flex shrink-0 items-center border-b border-line bg-paper-strong px-4 py-2 lg:hidden">
        <div
          role="group"
          aria-label="切换对话和预览"
          className="flex w-full rounded-full bg-fog p-1"
        >
          <button
            type="button"
            aria-pressed={mobileView === "chat"}
            aria-controls="project-chat-panel"
            onClick={() => setMobileView("chat")}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-xs font-medium transition-colors",
              mobileView === "chat"
                ? "bg-paper-strong text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            对话
            {session.activeRunId ? (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ember" aria-hidden="true" />
            ) : null}
          </button>
          <button
            type="button"
            aria-pressed={mobileView === "preview"}
            aria-controls="project-preview-panel"
            onClick={() => setMobileView("preview")}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-xs font-medium transition-colors",
              mobileView === "preview"
                ? "bg-paper-strong text-ink shadow-sm"
                : "text-muted hover:text-ink",
            )}
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            预览
            {session.previewVersion ? (
              <span className="text-[10px] text-muted">v{session.previewVersion.number}</span>
            ) : null}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:grid lg:grid-cols-[minmax(360px,0.9fr)_minmax(0,1.1fr)]">
        <ChatPanel
          id="project-chat-panel"
          className={cn(
            "min-h-0",
            mobileView === "chat" ? "flex" : "hidden",
            "lg:flex",
          )}
          messages={session.messages}
          currentVersionId={session.currentVersion?.id ?? null}
          currentVersionNumber={session.currentVersion?.number ?? null}
          viewingVersionId={session.previewVersion?.id ?? null}
          viewingVersionNumber={session.previewVersion?.number ?? null}
          latestRun={session.latestRun}
          activity={session.activity}
          activeRunId={session.activeRunId}
          stopping={session.stopping}
          streamNotice={session.streamNotice}
          isBusy={session.isBusy}
          maxPromptChars={maxPromptChars}
          onSend={session.sendPrompt}
          onRetry={session.retryLatest}
          onStop={session.stopRun}
          onRefresh={session.refresh}
          onViewVersion={session.viewVersion}
          onRestoreVersion={session.restoreVersion}
        />
        <PreviewPanel
          id="project-preview-panel"
          version={session.previewVersion}
          versions={session.versions}
          currentVersionId={session.currentVersion?.id ?? null}
          projectId={session.project.id}
          stack={session.project.stack}
          onViewVersion={session.viewVersion}
          onRestoreVersion={session.restoreVersion}
          className={cn(
            "min-h-0",
            mobileView === "preview" ? "flex" : "hidden",
            "lg:flex",
          )}
        />
      </div>
    </div>
  );
}
