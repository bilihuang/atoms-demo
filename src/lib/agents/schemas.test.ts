import { describe, expect, it } from "vitest";
import { hasBlockingIssues, projectPlanSchema, qaReviewSchema } from "./schemas";

describe("projectPlanSchema", () => {
  const validPlan = {
    title: "一天的待办",
    summary: "一个可持久化的待办应用",
    planSteps: [{ title: "实现待办列表", detail: "支持添加、完成和删除" }],
    acceptance: ["可以添加和删除待办", "刷新后数据保留"],
    dataKeys: ["todos"],
  };

  it("accepts a valid plan", () => {
    const parsed = projectPlanSchema.parse(validPlan);
    expect(parsed.title).toBe("一天的待办");
    expect(parsed.dataKeys).toEqual(["todos"]);
  });

  it("coerces string plan steps and missing optional fields", () => {
    const parsed = projectPlanSchema.parse({
      summary: "一个应用",
      planSteps: ["实现核心功能"],
      acceptance: ["可以操作"],
    });
    expect(parsed.title).toBeUndefined();
    expect(parsed.planSteps[0]).toEqual({ title: "实现核心功能", detail: "" });
    expect(parsed.dataKeys).toEqual([]);
  });

  it("normalizes a null title to undefined", () => {
    const parsed = projectPlanSchema.parse({ ...validPlan, title: null });
    expect(parsed.title).toBeUndefined();
  });

  it("rejects plans without acceptance criteria", () => {
    expect(() => projectPlanSchema.parse({ ...validPlan, acceptance: [] })).toThrow();
  });

  it("accepts safe data keys and rejects unsafe ones", () => {
    expect(projectPlanSchema.parse({ ...validPlan, dataKeys: ["todos", "filters_v2"] }).dataKeys).toEqual([
      "todos",
      "filters_v2",
    ]);
    expect(() =>
      projectPlanSchema.parse({ ...validPlan, dataKeys: ["../escape", "bad key"] }),
    ).toThrow();
  });
});

describe("qaReviewSchema", () => {
  it("normalizes common verdict and severity spellings", () => {
    const parsed = qaReviewSchema.parse({
      verdict: "needs_fix",
      issues: [{ severity: "high", title: "缺少删除功能", detail: "验收点要求可删除待办" }],
      summary: "还有一个阻塞问题",
    });
    expect(parsed.verdict).toBe("fix");
    expect(parsed.issues[0].severity).toBe("blocking");
    expect(hasBlockingIssues(parsed)).toBe(true);
  });

  it("treats absent severity as blocking", () => {
    const parsed = qaReviewSchema.parse({
      verdict: "fix",
      issues: [{ title: "运行时错误", detail: "调用不存在的函数" }],
    });
    expect(parsed.issues[0].severity).toBe("blocking");
  });

  it("passes when only nits are present", () => {
    const parsed = qaReviewSchema.parse({
      verdict: "fix",
      issues: [{ severity: "nit", title: "文案可优化", detail: "标题略显生硬" }],
    });
    expect(parsed.verdict).toBe("fix");
    expect(hasBlockingIssues(parsed)).toBe(false);
  });

  it("accepts verbose reviews, nullable fields, and more than ten issues", () => {
    const issues = Array.from({ length: 12 }, (_, index) => ({
      severity: "nit",
      title: "细节建议 " + index,
      detail: "这是很长的说明。".repeat(120),
      requirement: null,
    }));
    const parsed = qaReviewSchema.parse({
      verdict: "pass",
      issues,
      summary: null,
    });
    expect(parsed.issues).toHaveLength(12);
    expect(parsed.issues[0]?.requirement).toBeUndefined();
    expect(parsed.summary).toBeUndefined();
  });

  it("requires issues to have a title and detail", () => {
    expect(() =>
      qaReviewSchema.parse({ verdict: "fix", issues: [{ title: "缺少字段" }] }),
    ).toThrow();
  });
});
