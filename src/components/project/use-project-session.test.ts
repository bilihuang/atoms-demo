// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProjectPlan } from "@/lib/agents/schemas";
import { encodeSseEvent } from "@/lib/sse";
import type {
  MessageView,
  ProjectState,
  QaOutcome,
  RunEvent,
  VersionMeta,
} from "@/lib/types";
import { useProjectSession } from "./use-project-session";

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: router.refresh }),
}));

const now = "2026-01-01T00:00:00.000Z";

const plan: ProjectPlan = {
  title: "测试待办",
  summary: "做一个可以记住待办的测试应用。",
  planSteps: [{ title: "搭界面", detail: "生成单文件界面" }],
  acceptance: ["可以添加待办"],
  dataKeys: ["todos"],
};

const qa: QaOutcome = {
  verdict: "pass",
  issues: [],
  attempts: 1,
  repaired: false,
  semanticChecked: true,
};

const version: VersionMeta = {
  id: "version-1",
  number: 1,
  summary: "第一版测试应用",
  parentVersionId: null,
  authorAgent: "william",
  createdAt: now,
};

const userMessage: MessageView = {
  id: "message-user",
  role: "user",
  agent: null,
  kind: "text",
  content: "做一个待办应用",
  data: null,
  createdAt: now,
};

const planMessage: MessageView = {
  id: "message-plan",
  role: "assistant",
  agent: "bili",
  kind: "plan",
  content: plan.summary,
  data: { plan },
  createdAt: now,
};

const versionMessage: MessageView = {
  id: "message-version",
  role: "assistant",
  agent: "william",
  kind: "version",
  content: "已完成第一版。",
  data: {
    versionId: version.id,
    versionNumber: version.number,
    summary: version.summary,
    qa,
    repaired: false,
  },
  createdAt: now,
};

function createInitialState(): ProjectState {
  return {
    project: {
      id: "project-1",
      name: "未命名应用",
      summary: "",
      brief: null,
      currentVersionId: null,
      createdAt: now,
      updatedAt: now,
    },
    messages: [userMessage],
    versions: [],
    currentVersion: null,
    latestRun: {
      id: "run-1",
      status: "queued",
      error: null,
      userMessageId: userMessage.id,
      createdAt: now,
      finishedAt: null,
    },
    publication: null,
  };
}

function sseResponse(events: RunEvent[]): Response {
  const bytes = new TextEncoder().encode(events.map(encodeSseEvent).join(""));
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += 48) {
        controller.enqueue(bytes.slice(offset, offset + 48));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 201,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  router.refresh.mockReset();
});

describe("useProjectSession", () => {
  it("auto-starts a queued run, applies streamed events in order, and refreshes at success", async () => {
    const events: RunEvent[] = [
      { type: "run.started", runId: "run-1" },
      { type: "message", message: planMessage },
      { type: "step", stepId: "bili-1", agent: "bili", label: "拆解需求", status: "running", attempt: 1 },
      { type: "step", stepId: "bili-1", agent: "bili", label: "拆解需求", status: "done", attempt: 1 },
      { type: "step", stepId: "william-1", agent: "william", label: "实现应用", status: "running", attempt: 1 },
      { type: "build.progress", agent: "william", attempt: 1, chars: 120, lines: 4 },
      { type: "qa", attempt: 1, outcome: qa },
      { type: "version", version, html: "<html>app</html>", messageId: versionMessage.id },
      { type: "message", message: versionMessage },
      {
        type: "run.completed",
        runId: "run-1",
        versionId: version.id,
        versionNumber: version.number,
        messageId: versionMessage.id,
      },
    ];
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(sseResponse(events));

    const initialState = createInitialState();
    const { result } = renderHook(() =>
      useProjectSession(initialState.project.id, initialState),
    );

    await waitFor(() => expect(result.current.latestRun?.status).toBe("succeeded"), {
      timeout: 3000,
    });
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/runs/run-1/stream",
      expect.objectContaining({ method: "POST" }),
    );
    expect(result.current.messages.map((message) => message.id)).toEqual([
      userMessage.id,
      planMessage.id,
      versionMessage.id,
    ]);
    expect(result.current.project.name).toBe(plan.title);
    expect(result.current.project.brief).toEqual(plan);
    expect(result.current.project.currentVersionId).toBe(version.id);
    expect(result.current.currentVersion).toEqual({ ...version, html: "<html>app</html>" });
    expect(result.current.latestRun?.status).toBe("succeeded");
    expect(result.current.latestRun?.finishedAt).not.toBeNull();
    expect(result.current.activeRunId).toBeNull();
    expect(result.current.isBusy).toBe(false);
    expect(result.current.activity).toEqual({ steps: [], progress: null, qa: null });
  });

  it("retries a failed run without duplicating the user message and records terminal failure", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url === "/api/runs/failed-run/retry") {
        return jsonResponse({ runId: "retry-1", userMessage });
      }
      if (url === "/api/runs/retry-1/stream") {
        return sseResponse([
          { type: "run.started", runId: "retry-1" },
          { type: "step", stepId: "william-1", agent: "william", label: "实现应用", status: "running", attempt: 1 },
          { type: "run.failed", runId: "retry-1", status: "failed", message: "模型暂时不可用" },
        ]);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const initialState = createInitialState();
    const previousRun = initialState.latestRun;
    if (!previousRun) throw new Error("test fixture needs a run");
    initialState.latestRun = {
      ...previousRun,
      id: "failed-run",
      status: "failed",
      error: "旧错误",
    };

    const { result } = renderHook(() =>
      useProjectSession(initialState.project.id, initialState),
    );

    await act(async () => {
      const outcome = await result.current.retryLatest();
      expect(outcome.ok).toBe(true);
    });
    await waitFor(() => expect(result.current.latestRun?.status).toBe("failed"), {
      timeout: 3000,
    });
    await waitFor(() => expect(router.refresh).toHaveBeenCalledTimes(1));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/runs/failed-run/retry",
      expect.objectContaining({ method: "POST" }),
    );
    expect(result.current.latestRun?.id).toBe("retry-1");
    expect(result.current.latestRun?.error).toBe("模型暂时不可用");
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]).toEqual(userMessage);
    expect(result.current.currentVersion).toBeNull();
    expect(result.current.activeRunId).toBeNull();
    expect(result.current.isBusy).toBe(false);
  });
});
