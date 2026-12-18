"use client";

import { useEffect, useRef } from "react";
import { TEAM_LIST } from "@/lib/agents/team";
import type { MessageView, RunSummary } from "@/lib/types";
import { cn } from "@/lib/cn";
import { AgentAvatar } from "@/components/ui/agent-avatar";
import { ActivityCard } from "./activity-card";
import { ChatMessage } from "./chat-message";
import { Composer } from "./composer";
import { HistoricalVersionNotice } from "./historical-version-notice";
import { RunErrorCard } from "./run-error-card";
import { StreamNotice } from "./stream-notice";
import type { ActivityState, PromptOutcome } from "./use-project-session";

interface ChatPanelProps {
  id?: string;
  className?: string;
  messages: MessageView[];
  currentVersionId: string | null;
  currentVersionNumber: number | null;
  viewingVersionId: string | null;
  viewingVersionNumber: number | null;
  latestRun: RunSummary | null;
  activity: ActivityState;
  activeRunId: string | null;
  stopping: boolean;
  streamNotice: string | null;
  isBusy: boolean;
  maxPromptChars: number;
  onSend: (prompt: string) => Promise<PromptOutcome>;
  onRetry: () => Promise<PromptOutcome>;
  onStop: () => Promise<void>;
  onRefresh: () => Promise<PromptOutcome>;
  onViewVersion: (versionId: string) => Promise<PromptOutcome>;
  onRestoreVersion: (versionId: string) => Promise<PromptOutcome>;
}

function EmptyChat() {
  return (
    <div className="flex min-h-[280px] flex-1 flex-col items-center justify-center px-2 py-10 text-center">
      <div className="flex -space-x-2">
        {TEAM_LIST.map((agent) => (
          <AgentAvatar
            key={agent.id}
            agent={agent.id}
            size="lg"
            className="ring-4 ring-paper"
          />
        ))}
      </div>
      <p className="mt-4 font-display text-2xl text-ink">团队准备好听你的想法。</p>
      <p className="mt-2 max-w-[300px] text-[12px] leading-relaxed text-muted">
        bili 会先拆解需求，william 负责实现，neve 在交付前验收。
        每一次修改都会成为新的版本。
      </p>
    </div>
  );
}

export function ChatPanel({
  id,
  className,
  messages,
  currentVersionId,
  currentVersionNumber,
  viewingVersionId,
  viewingVersionNumber,
  latestRun,
  activity,
  activeRunId,
  stopping,
  streamNotice,
  isBusy,
  maxPromptChars,
  onSend,
  onRetry,
  onStop,
  onRefresh,
  onViewVersion,
  onRestoreVersion,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element || !stickToBottomRef.current) return;
    element.scrollTop = element.scrollHeight;
  }, [messages, activity, latestRun, streamNotice, activeRunId, stopping]);

  function handleScroll() {
    const element = scrollRef.current;
    if (!element) return;
    const distanceFromBottom = element.scrollHeight - element.scrollTop - element.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  }

  const waiting =
    !activeRunId &&
    latestRun !== null &&
    (latestRun.status === "queued" || latestRun.status === "running");
  const noticeMessage =
    !activeRunId
      ? (streamNotice ??
        (waiting && latestRun
          ? latestRun.status === "queued"
            ? "生成任务已排队，正在准备开始。"
            : "生成任务正在进行中。它可能在另一个窗口运行；完成后刷新状态即可看到结果。"
          : null))
      : null;

  const showError =
    !activeRunId &&
    latestRun !== null &&
    (latestRun.status === "failed" || latestRun.status === "cancelled");
  const viewingHistorical =
    currentVersionId !== null &&
    viewingVersionId !== null &&
    currentVersionId !== viewingVersionId &&
    currentVersionNumber !== null &&
    viewingVersionNumber !== null;

  return (
    <section
      id={id}
      aria-label="与智能体团队的对话"
      className={cn("min-h-0 min-w-0 flex-1 flex-col bg-paper/35", className)}
    >
      <h2 className="sr-only">与智能体团队对话</h2>

      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex -space-x-1.5">
            {TEAM_LIST.map((agent) => (
              <AgentAvatar
                key={agent.id}
                agent={agent.id}
                size="xs"
                className="ring-2 ring-paper"
              />
            ))}
          </div>
          <span className="text-[12px] font-medium text-ink">bili · william · neve</span>
        </div>
        <span className="hidden text-[11px] text-muted sm:inline">策划 → 实现 → 验收</span>
      </div>

      {viewingHistorical && currentVersionId && viewingVersionId ? (
        <HistoricalVersionNotice
          viewingVersionId={viewingVersionId}
          viewingVersionNumber={viewingVersionNumber}
          currentVersionId={currentVersionId}
          currentVersionNumber={currentVersionNumber}
          onViewVersion={onViewVersion}
          onRestoreVersion={onRestoreVersion}
        />
      ) : null}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-label="项目对话记录"
        aria-live="polite"
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 pb-4 sm:px-6"
      >
        {messages.length === 0 ? <EmptyChat /> : null}

        {messages.map((message) => (
          <ChatMessage
            key={message.id}
            message={message}
            currentVersionId={currentVersionId}
            viewingVersionId={viewingVersionId}
          />
        ))}

        {activeRunId ? <ActivityCard activity={activity} /> : null}
        {noticeMessage ? <StreamNotice message={noticeMessage} onRefresh={onRefresh} /> : null}
        {showError && latestRun ? <RunErrorCard run={latestRun} onRetry={onRetry} /> : null}
      </div>

      <Composer
        isBusy={isBusy}
        activeRunId={activeRunId}
        stopping={stopping}
        locked={viewingHistorical}
        lockedMessage="正在查看历史版本；返回当前版本或恢复后再继续迭代。"
        maxChars={maxPromptChars}
        onSend={onSend}
        onStop={onStop}
      />
    </section>
  );
}
