// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProjectPlan } from "@/lib/agents/schemas";
import { encodeSseEvent } from "@/lib/sse";
import type {
  MessageView,
  ProjectState,
  QaOutcome,
  RestoreVersionResponse,
  RunEvent,
  VersionMeta,
  VersionResponse,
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
  planSteps: [{ title: "搭界面", detail: "生成 React 界面" }],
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

const version2: VersionMeta = {
  ...version,
  id: "version-2",
  number: 2,
  summary: "第二版测试应用",
  parentVersionId: version.id,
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
      stack: "react",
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
      qa: null,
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

function jsonResponse(body: unknown, status = 201): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createVersionedState(): ProjectState {
  const base = createInitialState();
  return {
    ...base,
    project: {
      ...base.project,
      summary: version2.summary,
      brief: plan,
      currentVersionId: version2.id,
    },
    versions: [version, version2],
    currentVersion: { ...version2, html: "<html>v2</html>", files: null },
    latestRun: null,
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  router.refresh.mockReset();
});

describe("useProjectSession", () => {
  it("auto-starts a queued run, applies streamed events in order, and refreshes at success", async () => {
    const eventFiles = {
      "src/App.tsx": "export default function App() { return null; }",
    };
    const events: RunEvent[] = [
      { type: "run.started", runId: "run-1" },
      { type: "message", message: planMessage },
      { type: "step", stepId: "bili-1", agent: "bili", label: "拆解需求", status: "running", attempt: 1 },
      { type: "step", stepId: "bili-1", agent: "bili", label: "拆解需求", status: "done", attempt: 1 },
      { type: "step", stepId: "william-1", agent: "william", label: "实现应用", status: "running", attempt: 1 },
      { type: "build.progress", agent: "william", attempt: 1, chars: 120, lines: 4 },
      { type: "qa", attempt: 1, outcome: qa },
      {
        type: "version",
        version,
        html: "<html>app</html>",
        files: eventFiles,
        messageId: versionMessage.id,
      },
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
    expect(result.current.currentVersion).toEqual({
      ...version,
      html: "<html>app</html>",
      files: eventFiles,
    });
    expect(result.current.latestRun?.status).toBe("succeeded");
    expect(result.current.latestRun?.finishedAt).not.toBeNull();
    expect(result.current.activeRunId).toBeNull();
    expect(result.current.isBusy).toBe(false);
    expect(result.current.activity).toEqual({ steps: [], progress: null, qa: null });
  });

  it("retries a failed run without duplicating the user message and records terminal failure", async () => {
    const failureQa: QaOutcome = {
      verdict: "fix",
      issues: [
        {
          severity: "blocking",
          title: "棋盘方块高度可能不一致",
          detail: "缺少等高行轨道。",
          source: "rules",
        },
      ],
      attempts: 2,
      repaired: true,
      semanticChecked: true,
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url === "/api/runs/failed-run/retry") {
        return jsonResponse({ runId: "retry-1", userMessage }, 201);
      }
      if (url === "/api/runs/retry-1/stream") {
        return sseResponse([
          { type: "run.started", runId: "retry-1" },
          { type: "step", stepId: "william-1", agent: "william", label: "实现应用", status: "running", attempt: 1 },
          {
            type: "run.failed",
            runId: "retry-1",
            status: "failed",
            message: "模型暂时不可用",
            qa: failureQa,
          },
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
    expect(result.current.latestRun?.qa).toEqual(failureQa);
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]).toEqual(userMessage);
    expect(result.current.currentVersion).toBeNull();
    expect(result.current.activeRunId).toBeNull();
    expect(result.current.isBusy).toBe(false);
  });

  it("views a historical version and returns to the current version without changing it", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url === "/api/projects/project-1/versions/version-1") {
        const payload: VersionResponse = {
          version: { ...version, html: "<html>v1</html>", files: null },
        };
        return jsonResponse(payload, 200);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const initialState = createVersionedState();
    const { result } = renderHook(() =>
      useProjectSession(initialState.project.id, initialState),
    );

    await act(async () => {
      const outcome = await result.current.viewVersion(version.id);
      expect(outcome.ok).toBe(true);
    });
    expect(result.current.currentVersion?.id).toBe(version2.id);
    expect(result.current.previewVersion?.id).toBe(version.id);
    expect(result.current.previewVersion?.html).toBe("<html>v1</html>");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/projects/project-1/versions/version-1",
      expect.objectContaining({ cache: "no-store" }),
    );

    await act(async () => {
      const outcome = await result.current.viewVersion(version2.id);
      expect(outcome.ok).toBe(true);
    });
    expect(result.current.previewVersion?.id).toBe(version2.id);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("restores a historical version as a new current snapshot and refreshes the project", async () => {
    const version3: VersionMeta = {
      ...version2,
      id: "version-3",
      number: 3,
      summary: version.summary,
      parentVersionId: version2.id,
    };
    const restoredMessage: MessageView = {
      ...versionMessage,
      id: "message-restored",
      agent: null,
      content: "已从 Version 1 恢复，并保存为 Version 3。旧版本保持不变。",
      data: {
        versionId: version3.id,
        versionNumber: version3.number,
        summary: version3.summary,
        qa,
        repaired: false,
      },
    };
    const baseState = createVersionedState();
    const refreshedState: ProjectState = {
      ...baseState,
      project: {
        ...baseState.project,
        currentVersionId: version3.id,
        summary: version3.summary,
      },
      versions: [version, version2, version3],
      currentVersion: { ...version3, html: "<html>v1</html>", files: null },
      messages: [userMessage, restoredMessage],
    };
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      if (
        url === "/api/projects/project-1/versions/version-1/restore" &&
        init?.method === "POST"
      ) {
        const payload: RestoreVersionResponse = {
          version: { ...version3, html: "<html>v1</html>", files: null },
          message: restoredMessage,
        };
        return jsonResponse(payload, 201);
      }
      if (url === "/api/projects/project-1") {
        return jsonResponse(refreshedState, 200);
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const initialState = createVersionedState();
    const { result } = renderHook(() =>
      useProjectSession(initialState.project.id, initialState),
    );

    await act(async () => {
      const outcome = await result.current.restoreVersion(version.id);
      expect(outcome.ok).toBe(true);
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/projects/project-1/versions/version-1/restore",
      expect.objectContaining({ method: "POST" }),
    );
    expect(router.refresh).toHaveBeenCalledTimes(1);
    expect(result.current.currentVersion?.id).toBe(version3.id);
    expect(result.current.previewVersion?.id).toBe(version3.id);
    expect(result.current.project.currentVersionId).toBe(version3.id);
    expect(result.current.versions.map((item) => item.id)).toEqual([
      version.id,
      version2.id,
      version3.id,
    ]);
    expect(result.current.messages.some((message) => message.id === restoredMessage.id)).toBe(true);
  });

  it("rejects restoring the version that is already current", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const initialState = createVersionedState();
    const { result } = renderHook(() =>
      useProjectSession(initialState.project.id, initialState),
    );

    await act(async () => {
      const outcome = await result.current.restoreVersion(version2.id);
      expect(outcome.ok).toBe(false);
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
