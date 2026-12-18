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
      plan,
      currentVersion: null,
    });
    expect(messages[0].content).toContain("window.atoms.storage");
    expect(messages[0].content).toContain("do NOT use");
    expect(messages[1].content).toContain("Acceptance criteria");
    expect(messages[1].content).toContain("todos");
  });

  it("includes the current HTML on iteration and the previous candidate on repair", () => {
    const iteration = buildBuildMessages({
      userPrompt: "加一个筛选",
      plan,
      currentVersion: { number: 1, summary: "基础版", html: "<html>v1</html>" },
    });
    expect(iteration[1].content).toContain("<html>v1</html>");
    expect(iteration[1].content).toContain("FULL updated HTML");

    const repair = buildBuildMessages({
      userPrompt: "加一个筛选",
      plan,
      currentVersion: null,
      repair: {
        candidateHtml: "<html>candidate</html>",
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
    expect(repair[1].content).toContain("<html>candidate</html>");
    expect(repair[1].content).toContain("FULL corrected HTML");

    const truncatedRepair = buildBuildMessages({
      userPrompt: "加一个筛选",
      plan,
      currentVersion: null,
      repair: {
        candidateHtml: "<html>partial",
        attempt: 1,
        truncated: true,
        issues: [
          {
            severity: "blocking",
            title: "缺少 html 结束标签",
            detail: "输出可能被截断，缺少 </html>。",
            source: "rules",
          },
        ],
      },
    });
    expect(truncatedRepair[1].content).toContain("output-token limit");
    expect(truncatedRepair[1].content).toContain("COMPLETE");
  });

  it("asks neve to judge against the acceptance criteria and sandbox", () => {
    const messages = buildReviewMessages({
      userPrompt: "做一个待办应用",
      plan,
      html: "<html><body>demo</body></html>",
    });
    expect(messages[0].content).toContain("neve");
    expect(messages[0].content).toContain("sandboxed iframe");
    expect(messages[1].content).toContain("可以添加待办");
    expect(messages[1].content).toContain("<html><body>demo</body></html>");
  });
});
