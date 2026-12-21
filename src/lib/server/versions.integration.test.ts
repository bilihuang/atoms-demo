import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";
import type { ProjectPlan } from "@/lib/agents/schemas";
import { closeDatabase, getDb } from "@/lib/db";
import { messages, projects, versions, workspaces } from "@/lib/db/schema";
import { parseEnv } from "@/lib/env";
import type { QaOutcome, RestoreVersionResponse, VersionView } from "@/lib/types";
import { createProjectWithInitialRun, getProjectState, getPublicAppData, listProjects } from "@/lib/server/projects";
import { publishProject } from "@/lib/server/publications";
import { finishRun } from "@/lib/server/runs";
import { requireWorkspaceId } from "@/lib/server/workspace";
import { GET as getVersionRoute } from "@/app/api/projects/[id]/versions/[versionId]/route";
import { POST as createProjectRoute } from "@/app/api/projects/route";
import { POST as restoreVersionRoute } from "@/app/api/projects/[id]/versions/[versionId]/restore/route";

vi.mock("@/lib/server/workspace", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/workspace")>();
  return { ...actual, requireWorkspaceId: vi.fn() };
});

const planV1: ProjectPlan = {
  title: "版本集成测试",
  summary: "第一版",
  planSteps: [{ title: "搭建界面", detail: "生成静态页面" }],
  acceptance: ["可以查看内容"],
  dataKeys: ["items"],
};

const planV2: ProjectPlan = {
  ...planV1,
  summary: "第二版",
};

const qa: QaOutcome = {
  verdict: "pass",
  issues: [],
  attempts: 1,
  repaired: false,
  semanticChecked: true,
};

const v1Html = "<!DOCTYPE html><html><body>第一版</body></html>";
const v2Html = "<!DOCTYPE html><html><body>第二版</body></html>";
const v1Files = {
  "src/App.tsx": "export default function App() { return <main>第一版</main>; }",
  "src/styles.css": "main { padding: 16px; }",
};
const v2Files = {
  "src/App.tsx": "export default function App() { return <main>第二版</main>; }",
  "src/styles.css": "main { padding: 24px; }",
};
const createdWorkspaces: string[] = [];

afterEach(async () => {
  const ids = createdWorkspaces.splice(0);
  if (ids.length === 0) return;
  await getDb().delete(workspaces).where(inArray(workspaces.id, ids));
});

afterAll(async () => {
  await closeDatabase();
});

async function createWorkspace(): Promise<string> {
  const id = randomUUID();
  const db = getDb();
  await db.insert(workspaces).values({ id });
  createdWorkspaces.push(id);
  return id;
}

async function createVersionedProject(workspaceId: string) {
  const db = getDb();
  const [project] = await db
    .insert(projects)
    .values({
      workspaceId,
      name: "版本集成测试",
      summary: planV2.summary,
      brief: planV2,
    })
    .returning();
  if (!project) throw new Error("failed to create project fixture");

  const [v1] = await db
    .insert(versions)
    .values({
      projectId: project.id,
      number: 1,
      html: v1Html,
      files: v1Files,
      summary: planV1.summary,
      plan: planV1,
    })
    .returning();
  const [v2] = await db
    .insert(versions)
    .values({
      projectId: project.id,
      number: 2,
      html: v2Html,
      files: v2Files,
      summary: planV2.summary,
      plan: planV2,
      parentVersionId: v1?.id ?? null,
    })
    .returning();
  if (!v1 || !v2) throw new Error("failed to create version fixtures");

  await db
    .update(projects)
    .set({ currentVersionId: v2.id, summary: planV2.summary, brief: planV2 })
    .where(eq(projects.id, project.id));

  await db.insert(messages).values({
    projectId: project.id,
    role: "assistant",
    agent: "william",
    kind: "version",
    content: "第一版已完成。",
    data: {
      versionId: v1.id,
      versionNumber: 1,
      summary: planV1.summary,
      qa,
      repaired: false,
    },
  });

  return { projectId: project.id, v1, v2 };
}

describe("project and version integration", () => {
  it("creates a queued project transactionally and isolates it by workspace", async () => {
    const workspaceId = randomUUID();
    createdWorkspaces.push(workspaceId);
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error("integration test DATABASE_URL is missing");
    const config = parseEnv({ DATABASE_URL: databaseUrl, LLM_MODE: "mock" });

    const created = await createProjectWithInitialRun({
      workspaceId,
      prompt: "做一个集成测试待办应用",
      stack: "react",
      config,
    });
    const state = await getProjectState(created.projectId, workspaceId);

    expect(state?.messages[0]?.role).toBe("user");
    expect(state?.messages[0]?.content).toBe("做一个集成测试待办应用");
    expect(state?.latestRun?.status).toBe("queued");
    expect(state?.currentVersion).toBeNull();
    expect(await getProjectState(created.projectId, randomUUID())).toBeNull();

    const listed = await listProjects(workspaceId);
    expect(listed[0]).toMatchObject({
      id: created.projectId,
      currentVersionNumber: null,
      stack: "react",
    });
  });

  it("infers the stack from the prompt, defaults React, keeps an explicit override, and rejects unsupported stacks", async () => {
    const workspaceId = await createWorkspace();
    vi.mocked(requireWorkspaceId).mockResolvedValue(workspaceId);
    const request = (body: Record<string, unknown>) =>
      new Request("http://integration.test/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });

    const inferredVueResponse = await createProjectRoute(
      request({ prompt: "用 Vue 3 做一个待办" }),
    );
    expect(inferredVueResponse.status).toBe(201);
    const inferredVue = (await inferredVueResponse.json()) as { projectId: string; runId: string };
    const vueState = await getProjectState(inferredVue.projectId, workspaceId);
    expect(vueState?.project.stack).toBe("vue");
    expect(vueState?.messages[0]?.content).toBe("用 Vue 3 做一个待办");
    expect((await listProjects(workspaceId))[0]).toMatchObject({ stack: "vue" });

    const plainResponse = await createProjectRoute(request({ prompt: "做一个普通待办" }));
    expect(plainResponse.status).toBe(201);
    const plainCreated = (await plainResponse.json()) as { projectId: string };
    expect((await getProjectState(plainCreated.projectId, workspaceId))?.project.stack).toBe(
      "react",
    );

    const inferredReactResponse = await createProjectRoute(
      request({ prompt: "请用 React 做一个普通待办" }),
    );
    expect(inferredReactResponse.status).toBe(201);
    const inferredReact = (await inferredReactResponse.json()) as { projectId: string };
    expect((await getProjectState(inferredReact.projectId, workspaceId))?.project.stack).toBe(
      "react",
    );

    // Explicit API overrides remain supported; the UI never sends one.
    const explicitResponse = await createProjectRoute(
      request({ prompt: "做一个普通待办", stack: "vue" }),
    );
    expect(explicitResponse.status).toBe(201);
    const explicitCreated = (await explicitResponse.json()) as { projectId: string };
    expect((await getProjectState(explicitCreated.projectId, workspaceId))?.project.stack).toBe(
      "vue",
    );

    const before = await listProjects(workspaceId);
    const invalidResponse = await createProjectRoute(request({ prompt: "不支持的栈", stack: "svelte" }));
    expect(invalidResponse.status).toBe(400);
    expect(await listProjects(workspaceId)).toHaveLength(before.length);
  });

  it("treats projects created before the stack column as React", async () => {
    const workspaceId = await createWorkspace();
    const [legacy] = await getDb()
      .insert(projects)
      .values({ workspaceId, name: "旧项目" })
      .returning();
    if (!legacy) throw new Error("failed to create legacy project fixture");
    expect(legacy.stack).toBe("react");
    const state = await getProjectState(legacy.id, workspaceId);
    expect(state?.project.stack).toBe("react");
    expect((await listProjects(workspaceId)).find((item) => item.id === legacy.id)?.stack).toBe(
      "react",
    );
  });

  it("returns the persisted QA issues of the latest failed run", async () => {
    const workspaceId = randomUUID();
    createdWorkspaces.push(workspaceId);
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) throw new Error("integration test DATABASE_URL is missing");
    const config = parseEnv({ DATABASE_URL: databaseUrl, LLM_MODE: "mock" });
    const created = await createProjectWithInitialRun({
      workspaceId,
      prompt: "做一个带棋盘的集成测试应用",
      stack: "react",
      config,
    });
    const failureQa: QaOutcome = {
      verdict: "fix",
      issues: [
        {
          severity: "blocking",
          title: "棋盘方块高度可能不一致",
          detail: "缺少等高行轨道。",
          requirement: "方块大小一致",
          source: "rules",
        },
      ],
      attempts: 2,
      repaired: true,
      semanticChecked: true,
    };

    await finishRun({
      workspaceId,
      runId: created.runId,
      status: "failed",
      error: "未通过 neve 验收：棋盘方块高度可能不一致。",
      qa: failureQa,
    });

    const state = await getProjectState(created.projectId, workspaceId);
    expect(state?.latestRun?.status).toBe("failed");
    expect(state?.latestRun?.qa).toEqual(failureQa);
  });

  it("serves, restores, and publishes versions through API routes with workspace isolation", async () => {
    const workspaceId = await createWorkspace();
    const otherWorkspaceId = await createWorkspace();
    const fixture = await createVersionedProject(workspaceId);
    const publication = await publishProject({
      workspaceId,
      projectId: fixture.projectId,
    });
    expect(publication.versionNumber).toBe(2);

    const workspaceRequirement = vi.mocked(requireWorkspaceId);
    workspaceRequirement.mockResolvedValue(otherWorkspaceId);
    const denied = await getVersionRoute(new Request("http://integration.test"), {
      params: Promise.resolve({ id: fixture.projectId, versionId: fixture.v1.id }),
    });
    expect(denied.status).toBe(404);

    workspaceRequirement.mockResolvedValue(workspaceId);
    const read = await getVersionRoute(new Request("http://integration.test"), {
      params: Promise.resolve({ id: fixture.projectId, versionId: fixture.v1.id }),
    });
    expect(read.status).toBe(200);
    const readBody = (await read.json()) as { version: VersionView };
    expect(readBody.version.html).toBe(v1Html);
    expect(readBody.version.files).toEqual(v1Files);

    const restore = await restoreVersionRoute(
      new Request("http://integration.test", { method: "POST" }),
      { params: Promise.resolve({ id: fixture.projectId, versionId: fixture.v1.id }) },
    );
    expect(restore.status).toBe(201);
    const restoreBody = (await restore.json()) as RestoreVersionResponse;
    expect(restoreBody.version.number).toBe(3);
    expect(restoreBody.version.html).toBe(v1Html);
    expect(restoreBody.version.files).toEqual(v1Files);
    expect(restoreBody.message.agent).toBeNull();
    expect(restoreBody.message.kind).toBe("version");

    const state = await getProjectState(fixture.projectId, workspaceId);
    expect(state?.currentVersion?.number).toBe(3);
    expect(state?.currentVersion?.html).toBe(v1Html);
    expect(state?.currentVersion?.files).toEqual(v1Files);
    expect(state?.versions.map((version) => version.number)).toEqual([1, 2, 3]);
    expect(state?.project.brief).toEqual(planV1);
    expect(state?.project.summary).toBe(planV1.summary);
    expect(state?.versions.find((version) => version.number === 3)?.parentVersionId).toBe(
      fixture.v2.id,
    );

    const restoreData = restoreBody.message.data;
    expect(restoreData).not.toBeNull();
    if (restoreData && "qa" in restoreData) {
      expect(restoreData.qa).toEqual(qa);
    }

    // Publishing is a snapshot: restoring the project must not change the live URL until republish.
    const publicApp = await getPublicAppData(publication.slug);
    expect(publicApp?.versionNumber).toBe(2);
    expect(publicApp?.html).toBe(v2Html);

    const oldVersion = await getVersionRoute(new Request("http://integration.test"), {
      params: Promise.resolve({ id: fixture.projectId, versionId: fixture.v1.id }),
    });
    expect(oldVersion.status).toBe(200);
  });
});
