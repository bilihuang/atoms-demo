"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ProjectPlan } from "@/lib/agents/schemas";
import type { AgentId } from "@/lib/agents/team";
import { postJson, readApiError } from "@/lib/client-api";
import { SseParser } from "@/lib/sse";
import type {
  CreateRunResponse,
  MessageView,
  ProjectState,
  PublicationView,
  QaOutcome,
  RestoreVersionResponse,
  RunEvent,
  StepStatus,
  VersionMeta,
  VersionResponse,
  VersionView,
} from "@/lib/types";

export interface ActivityStep {
  stepId: string;
  agent: AgentId;
  label: string;
  status: StepStatus;
  attempt?: number;
  detail?: string;
}

export interface ActivityState {
  steps: ActivityStep[];
  progress: { attempt: number; chars: number; lines: number } | null;
  qa: { attempt: number; outcome: QaOutcome } | null;
}

export interface PromptResult {
  ok: true;
}

export interface PromptFailure {
  ok: false;
  error: string;
  code?: string;
}

export type PromptOutcome = PromptResult | PromptFailure;

function createEmptyActivity(): ActivityState {
  return { steps: [], progress: null, qa: null };
}

function mergeMessage(previous: MessageView[], message: MessageView): MessageView[] {
  const index = previous.findIndex((item) => item.id === message.id);
  if (index === -1) return [...previous, message];
  const next = [...previous];
  next[index] = message;
  return next;
}

function mergeStep(previous: ActivityStep[], step: ActivityStep): ActivityStep[] {
  const index = previous.findIndex((item) => item.stepId === step.stepId);
  if (index === -1) return [...previous, step];
  const next = [...previous];
  next[index] = step;
  return next;
}

function mergeVersionMeta(previous: VersionMeta[], version: VersionMeta): VersionMeta[] {
  const index = previous.findIndex((item) => item.id === version.id);
  if (index === -1) return [...previous, version];
  const next = [...previous];
  next[index] = version;
  return next;
}

function planFromMessage(message: MessageView): ProjectPlan | null {
  if (message.kind !== "plan" || !message.data || !("plan" in message.data)) return null;
  return message.data.plan;
}

function errorMessageFromUnknown(error: unknown): string {
  return error instanceof Error ? error.message : "连接中断，请稍后重试。";
}

/**
 * Client-side run/session state machine for one project.
 * The committed DB state is authoritative on load; SSE events update the live
 * transcript, and a recovery fetch reconciles interrupted streams.
 */
export function useProjectSession(projectId: string, initialState: ProjectState) {
  const router = useRouter();
  const [project, setProject] = useState(initialState.project);
  const [messages, setMessages] = useState(initialState.messages);
  const [versions, setVersions] = useState(initialState.versions);
  const [currentVersion, setCurrentVersion] = useState(initialState.currentVersion);
  // A fetched historical snapshot; null means the current version is shown.
  const [selectedVersion, setSelectedVersion] = useState<VersionView | null>(null);
  const [latestRun, setLatestRun] = useState(initialState.latestRun);
  const [publication, setPublication] = useState(initialState.publication);
  const [activity, setActivity] = useState<ActivityState>(() => createEmptyActivity());
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [streamNotice, setStreamNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const attemptedRunIdsRef = useRef(new Set<string>());
  const stoppingRef = useRef(false);
  const unmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Delay abort by one task so React StrictMode's simulated cleanup/remount
  // does not cancel the first in-flight generation.
  useEffect(() => {
    if (unmountTimerRef.current) {
      clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    return () => {
      unmountTimerRef.current = setTimeout(() => {
        unmountTimerRef.current = null;
        abortRef.current?.abort();
      }, 0);
    };
  }, []);

  const refresh = useCallback(async (): Promise<PromptOutcome> => {
    try {
      const response = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
      if (!response.ok) {
        const { message, code } = await readApiError(response);
        return { ok: false, error: message, code };
      }
      const state = (await response.json()) as ProjectState;
      setProject(state.project);
      setMessages(state.messages);
      setVersions(state.versions);
      setCurrentVersion(state.currentVersion);
      setSelectedVersion(null);
      setLatestRun(state.latestRun);
      setPublication(state.publication);
      setStreamNotice(null);
      return { ok: true };
    } catch {
      return { ok: false, error: "网络异常，无法刷新项目状态。" };
    }
  }, [projectId]);

  const beginRun = useCallback(
    async (runId: string) => {
      attemptedRunIdsRef.current.add(runId);
      setActiveRunId(runId);
      setActivity(createEmptyActivity());
      setStreamNotice(null);
      setLatestRun((previous) =>
        previous && previous.id === runId
          ? { ...previous, status: "running", error: null, finishedAt: null }
          : {
              id: runId,
              status: "running",
              error: null,
              qa: null,
              userMessageId: "",
              createdAt: new Date().toISOString(),
              finishedAt: null,
            },
      );

      const controller = new AbortController();
      abortRef.current = controller;
      let terminal = false;

      try {
        const response = await fetch(`/api/runs/${runId}/stream`, {
          method: "POST",
          headers: { Accept: "text/event-stream" },
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          const { message } = await readApiError(response);
          if (!controller.signal.aborted) {
            setStreamNotice(message);
            await refresh();
          }
          return;
        }
        if (!response.body) {
          setStreamNotice("浏览器没有收到生成流，正在刷新状态。");
          await refresh();
          return;
        }

        const parser = new SseParser();
        const decoder = new TextDecoder();

        const applyEvent = (event: RunEvent): void => {
          switch (event.type) {
            case "message": {
              setMessages((previous) => mergeMessage(previous, event.message));
              const plan = planFromMessage(event.message);
              if (plan) {
                setProject((previous) => ({
                  ...previous,
                  name:
                    previous.brief === null && plan.title ? plan.title : previous.name,
                  summary: plan.summary,
                  brief: plan,
                }));
              }
              break;
            }
            case "step":
              setActivity((previous) => ({
                ...previous,
                steps: mergeStep(previous.steps, {
                  stepId: event.stepId,
                  agent: event.agent,
                  label: event.label,
                  status: event.status,
                  attempt: event.attempt,
                  detail: event.detail,
                }),
              }));
              break;
            case "build.progress":
              setActivity((previous) => ({
                ...previous,
                progress: {
                  attempt: event.attempt,
                  chars: event.chars,
                  lines: event.lines,
                },
              }));
              break;
            case "qa":
              setActivity((previous) => ({
                ...previous,
                qa: { attempt: event.attempt, outcome: event.outcome },
              }));
              break;
            case "version":
              setCurrentVersion({
                ...event.version,
                html: event.html,
                files: event.files,
              });
              setVersions((previous) => mergeVersionMeta(previous, event.version));
              setSelectedVersion(null);
              setProject((previous) => ({
                ...previous,
                currentVersionId: event.version.id,
              }));
              break;
            case "run.completed":
              terminal = true;
              setLatestRun((previous) =>
                previous && previous.id === event.runId
                  ? {
                      ...previous,
                      status: "succeeded",
                      error: null,
                      finishedAt: new Date().toISOString(),
                    }
                  : previous,
              );
              break;
            case "run.failed":
              terminal = true;
              setLatestRun((previous) =>
                previous && previous.id === event.runId
                  ? {
                      ...previous,
                      status: event.status,
                      error: event.status === "failed" ? event.message : null,
                      qa: event.qa ?? null,
                      finishedAt: new Date().toISOString(),
                    }
                  : previous,
              );
              break;
            case "run.started":
            case "plan":
              break;
          }
        };

        const reader = response.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          for (const event of parser.push(decoder.decode(value, { stream: true }))) {
            applyEvent(event);
          }
        }
        for (const event of [...parser.push(decoder.decode()), ...parser.finish()]) {
          applyEvent(event);
        }

        if (!terminal && !controller.signal.aborted) {
          setStreamNotice("生成流已结束，正在刷新项目状态。");
          await refresh();
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setStreamNotice(errorMessageFromUnknown(error));
          await refresh();
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setActiveRunId((previous) => (previous === runId ? null : previous));
        setActivity(createEmptyActivity());
        if (terminal) router.refresh();
      }
    },
    [refresh, router],
  );

  useEffect(() => {
    if (activeRunId || stopping) return;
    if (!latestRun || latestRun.status !== "queued") return;
    if (attemptedRunIdsRef.current.has(latestRun.id)) return;
    void beginRun(latestRun.id);
  }, [activeRunId, beginRun, latestRun, stopping]);

  const sendPrompt = useCallback(
    async (prompt: string): Promise<PromptOutcome> => {
      if (activeRunId || stopping) {
        return { ok: false, error: "已经有一项生成在进行中，请稍候。", code: "busy" };
      }
      if (latestRun && (latestRun.status === "queued" || latestRun.status === "running")) {
        return { ok: false, error: "已经有一项生成在进行中，请稍候。", code: "busy" };
      }

      const result = await postJson<CreateRunResponse>(`/api/projects/${projectId}/runs`, {
        prompt,
      });
      if (!result.ok) {
        return { ok: false, error: result.error, code: result.code };
      }

      const data = result.data;
      setMessages((previous) => mergeMessage(previous, data.userMessage));
      setLatestRun({
        id: data.runId,
        status: "running",
        error: null,
        qa: null,
        userMessageId: data.userMessage.id,
        createdAt: new Date().toISOString(),
        finishedAt: null,
      });
      setActivity(createEmptyActivity());
      setStreamNotice(null);
      void beginRun(data.runId);
      return { ok: true };
    },
    [activeRunId, beginRun, latestRun, projectId, stopping],
  );

  const retryLatest = useCallback(async (): Promise<PromptOutcome> => {
    if (!latestRun || (latestRun.status !== "failed" && latestRun.status !== "cancelled")) {
      return { ok: false, error: "当前没有可以重试的生成任务。" };
    }
    if (activeRunId || stopping) {
      return { ok: false, error: "生成仍在进行，请稍候。" };
    }

    const result = await postJson<CreateRunResponse>(`/api/runs/${latestRun.id}/retry`);
    if (!result.ok) {
      return { ok: false, error: result.error, code: result.code };
    }

    const data = result.data;
    setLatestRun({
      id: data.runId,
      status: "running",
      error: null,
      qa: null,
      userMessageId: data.userMessage.id,
      createdAt: new Date().toISOString(),
      finishedAt: null,
    });
    setActivity(createEmptyActivity());
    setStreamNotice(null);
    void beginRun(data.runId);
    return { ok: true };
  }, [activeRunId, beginRun, latestRun, stopping]);

  const stopRun = useCallback(async () => {
    const runId = activeRunId;
    if (!runId || stoppingRef.current) return;

    stoppingRef.current = true;
    setStopping(true);
    try {
      // Mark the run cancelled in the database before aborting the request, so
      // a finalization race cannot leave an ambiguous cancelled-but-saved run.
      try {
        await fetch(`/api/runs/${runId}/cancel`, { method: "POST", cache: "no-store" });
      } catch {
        // The abort below still signals the streaming route to cancel.
      }
      abortRef.current?.abort();
      await new Promise<void>((resolve) => setTimeout(resolve, 60));
      await refresh();
    } finally {
      stoppingRef.current = false;
      setStopping(false);
    }
  }, [activeRunId, refresh]);

  const publish = useCallback(async (): Promise<PromptOutcome> => {
    const result = await postJson<{ publication: PublicationView }>(
      `/api/projects/${projectId}/publish`,
    );
    if (!result.ok) {
      return { ok: false, error: result.error, code: result.code };
    }
    setPublication(result.data.publication);
    return { ok: true };
  }, [projectId]);

  const viewVersion = useCallback(
    async (versionId: string): Promise<PromptOutcome> => {
      if (currentVersion?.id === versionId) {
        setSelectedVersion(null);
        return { ok: true };
      }
      if (selectedVersion?.id === versionId) return { ok: true };
      if (!versions.some((version) => version.id === versionId)) {
        return { ok: false, error: "版本不存在，请刷新后重试。" };
      }
      try {
        const response = await fetch(`/api/projects/${projectId}/versions/${versionId}`, {
          cache: "no-store",
        });
        if (!response.ok) {
          const { message, code } = await readApiError(response);
          return { ok: false, error: message, code };
        }
        const data = (await response.json()) as VersionResponse;
        setSelectedVersion(data.version);
        return { ok: true };
      } catch {
        return { ok: false, error: "网络异常，无法加载历史版本。" };
      }
    },
    [currentVersion?.id, projectId, selectedVersion?.id, versions],
  );

  const restoreVersion = useCallback(
    async (versionId: string): Promise<PromptOutcome> => {
      if (activeRunId || stopping) {
        return { ok: false, error: "生成仍在进行，请稍候。" };
      }
      if (latestRun && (latestRun.status === "queued" || latestRun.status === "running")) {
        return { ok: false, error: "生成仍在进行，请稍候。" };
      }
      if (currentVersion?.id === versionId) {
        return { ok: false, error: "当前已经是这个版本。" };
      }

      const result = await postJson<RestoreVersionResponse>(
        `/api/projects/${projectId}/versions/${versionId}/restore`,
      );
      if (!result.ok) {
        return { ok: false, error: result.error, code: result.code };
      }

      setSelectedVersion(null);
      const refreshed = await refresh();
      if (!refreshed.ok) return refreshed;
      router.refresh();
      return { ok: true };
    },
    [activeRunId, currentVersion?.id, latestRun, projectId, refresh, router, stopping],
  );

  const isBusy =
    activeRunId !== null ||
    stopping ||
    latestRun?.status === "queued" ||
    latestRun?.status === "running";

  const previewVersion = selectedVersion ?? currentVersion;

  return {
    project,
    messages,
    versions,
    currentVersion,
    previewVersion,
    latestRun,
    publication,
    activity,
    activeRunId,
    stopping,
    streamNotice,
    isBusy,
    sendPrompt,
    retryLatest,
    stopRun,
    refresh,
    publish,
    viewVersion,
    restoreVersion,
  };
}
