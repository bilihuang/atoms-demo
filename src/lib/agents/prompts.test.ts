import { describe, expect, it } from "vitest";
import type { ProjectPlan } from "./schemas";
import { buildBuildMessages, buildPlanMessages, buildReviewMessages } from "./prompts";

const plan: ProjectPlan = {
  title: "Demo",
  summary: "一个待办应用",
  planSteps: [{ title: "实现列表", detail: "添加、完成、删除" }],
  acceptance: ["可以添加待办", "刷新后数据保留"],
  dataKeys: ["todos"],
};

describe("prompt builders", () => {
  it("includes the user request and context for a new project", () => {
    const messages = buildPlanMessages({
      userPrompt: "做一个待办应用",
      stack: "react",
      brief: null,
      currentVersion: null,
    });
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("bili");
    expect(messages[1].content).toContain("做一个待办应用");
    expect(messages[1].content).toContain("new project");
    expect(messages[1].content).not.toContain("Existing brief");
  });

  it("adds the existing brief and current version for iterations", () => {
    const messages = buildPlanMessages({
      userPrompt: "把主题改成暖色",
      stack: "react",
      brief: plan,
      currentVersion: { number: 2, summary: "上一版说明" },
    });
    expect(messages[1].content).toContain("Existing brief");
    expect(messages[1].content).toContain("v2");
    expect(messages[1].content).toContain("Current delivered version");
  });

  it("gives william the full plan and the storage contract", () => {
    const messages = buildBuildMessages({
      userPrompt: "做一个待办应用",
      stack: "react",
      plan,
      currentVersion: null,
    });
    expect(messages[0].content).toContain("window.atoms.storage");
    expect(messages[0].content).toContain("Do NOT use fetch");
    expect(messages[0].content).toContain("Vite + React + TypeScript");
    expect(messages[0].content).toContain("### FILE: src/App.tsx");
    expect(messages[1].content).toContain("Acceptance criteria");
    expect(messages[1].content).toContain("todos");
  });

  it("includes current source on iteration and the previous candidate on repair", () => {
    const iteration = buildBuildMessages({
      userPrompt: "加一个筛选",
      stack: "react",
      plan,
      currentVersion: {
        number: 1,
        summary: "基础版",
        files: {
          "src/App.tsx": "export default function App() { return <main>v1</main>; }",
          "src/styles.css": "main { padding: 24px; }",
        },
      },
    });
    expect(iteration[1].content).toContain("src/App.tsx");
    expect(iteration[1].content).toContain("export default function App");
    expect(iteration[1].content).toContain("FULL updated editable source files");

    const repair = buildBuildMessages({
      userPrompt: "加一个筛选",
      stack: "react",
      plan,
      currentVersion: null,
      repair: {
        candidateOutput: "### FILE: src/App.tsx\n```tsx\nexport default function App() { return null; }\n```",
        attempt: 1,
        issues: [
          {
            severity: "blocking",
            title: "缺少删除",
            detail: "验收点要求可删除待办",
            source: "review",
          },
        ],
      },
    });
    expect(repair[1].content).toContain("缺少删除");
    expect(repair[1].content).toContain("export default function App");
    expect(repair[1].content).toContain("FULL corrected editable source files");

    const truncatedRepair = buildBuildMessages({
      userPrompt: "加一个筛选",
      stack: "react",
      plan,
      currentVersion: null,
      repair: {
        candidateOutput: "### FILE: src/App.tsx\n```tsx\npartial",
        attempt: 1,
        truncated: true,
        issues: [
          {
            severity: "blocking",
            title: "文件块未闭合",
            detail: "输出可能被截断，缺少代码围栏结束标记。",
            source: "rules",
          },
        ],
      },
    });
    expect(truncatedRepair[1].content).toContain("output-token limit");
    expect(truncatedRepair[1].content).toContain("COMPLETE");
  });

  it("tells william to rebuild from a legacy HTML version when no React source exists", () => {
    const messages = buildBuildMessages({
      userPrompt: "加一个筛选",
      stack: "react",
      plan,
      currentVersion: { number: 1, summary: "旧版", files: null },
    });
    expect(messages[1].content).toContain("legacy single-file HTML");
    expect(messages[1].content).toContain("Rebuild the app as a React project");
  });

  it("requires explicit game invariants in planning, building, and review", () => {
    const planMessages = buildPlanMessages({
      userPrompt: "做一个 2048 游戏",
      stack: "react",
      brief: null,
      currentVersion: null,
    });
    expect(planMessages[0].content).toContain("spawns no new tile");

    const buildMessages = buildBuildMessages({
      userPrompt: "做一个 2048 游戏",
      stack: "react",
      plan,
      currentVersion: null,
    });
    expect(buildMessages[0].content).toContain("Never treat two empty cells as a change");
    expect(buildMessages[0].content).toContain("grid-template-rows");
    expect(buildMessages[0].content).toContain("aspect-ratio: 1 / 1");

    const reviewMessages = buildReviewMessages({
      userPrompt: "做一个 2048 游戏",
      stack: "react",
      plan,
      files: {
        "src/App.tsx": "export default function App() { return null; }",
        "src/styles.css": "main { display: grid; }",
      },
    });
    expect(reviewMessages[0].content).toContain("Empty-to-empty cells");
    expect(reviewMessages[0].content).toContain("grid-template-rows");
  });

  it("gives Vue projects Vue-specific prompts and guardrails", () => {
    const planMessages = buildPlanMessages({
      userPrompt: "做一个 Vue 待办应用",
      stack: "vue",
      brief: null,
      currentVersion: null,
    });
    expect(planMessages[0].content).toContain("Vue 3 + TypeScript");
    expect(planMessages[0].content).toContain("Only Vue is available");

    const buildMessages = buildBuildMessages({
      userPrompt: "做一个 Vue 待办应用",
      stack: "vue",
      plan,
      currentVersion: null,
    });
    expect(buildMessages[0].content).toContain("src/App.vue");
    expect(buildMessages[0].content).toContain('<script setup lang="ts">');
    expect(buildMessages[0].content).toContain('Use only imports from "vue"');
    expect(buildMessages[0].content).toContain("Vue 3 + TypeScript");

    const reviewMessages = buildReviewMessages({
      userPrompt: "做一个 Vue 待办应用",
      stack: "vue",
      plan,
      files: {
        "src/App.vue": '<script setup lang="ts"></script><template><main /></template>',
        "src/styles.css": "main { color: red; }",
      },
    });
    expect(reviewMessages[0].content).toContain("Vue component checks");
    expect(reviewMessages[0].content).toContain("src/App.vue");
    expect(reviewMessages[1].content).toContain("Candidate Vue source files");
  });

  it("asks neve to judge against the acceptance criteria and sandbox", () => {
    const messages = buildReviewMessages({
      userPrompt: "做一个待办应用",
      stack: "react",
      plan,
      files: {
        "src/App.tsx": "export default function App() { return <main>demo</main>; }",
        "src/styles.css": "main { color: red; }",
      },
    });
    expect(messages[0].content).toContain("neve");
    expect(messages[0].content).toContain("sandboxed iframe");
    expect(messages[0].content).toContain("React and React DOM");
    expect(messages[1].content).toContain("可以添加待办");
    expect(messages[1].content).toContain("export default function App");
  });
});
