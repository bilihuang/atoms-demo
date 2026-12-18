import { z } from "zod";

const planStepSchema = z.preprocess(
  (value) => (typeof value === "string" ? { title: value, detail: "" } : value),
  z.object({
    title: z.string().trim().min(1).max(120),
    detail: z.string().trim().max(500).default(""),
  }),
);

/**
 * bili 的结构化方案。title 只在首次构建时采用；后续迭代以摘要、验收点
 * 和数据键作为持续更新的项目上下文。
 */
export const projectPlanSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .nullable()
    .optional()
    .transform((value) => value ?? undefined),
  summary: z.string().trim().min(1).max(800),
  planSteps: z.array(planStepSchema).min(1).max(10),
  acceptance: z.array(z.string().trim().min(1).max(500)).min(1).max(10),
  dataKeys: z
    .array(z.string().trim().regex(/^[A-Za-z][A-Za-z0-9_-]{0,49}$/))
    .max(20)
    .optional()
    .default([]),
});

export type ProjectPlan = z.infer<typeof projectPlanSchema>;
export type PlanStep = z.infer<typeof planStepSchema>;

function normalizeSeverity(value: unknown): "blocking" | "nit" {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["blocking", "high", "critical", "blocker", "major"].includes(normalized)) return "blocking";
    if (["nit", "low", "minor", "suggestion", "info"].includes(normalized)) return "nit";
  }
  return "blocking";
}

function normalizeVerdict(value: unknown): "pass" | "fix" {
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["pass", "passed", "approve", "approved", "ok"].includes(normalized)) return "pass";
    if (["fix", "needs_fix", "needs-fix", "revise", "reject", "rejected", "fail", "failed"].includes(normalized)) {
      return "fix";
    }
  }
  return "fix";
}

const qaIssueSchema = z.object({
  severity: z.preprocess(normalizeSeverity, z.enum(["blocking", "nit"])),
  // The reviewer is allowed to be detailed, especially when describing a
  // visual or game-logic bug. Rejecting a verbose but valid review forced
  // users to retry generation for a model-formatting technicality.
  title: z.string().trim().min(1).max(300),
  detail: z.string().trim().min(1).max(4_000),
  requirement: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().trim().max(1_000).optional(),
  ),
});

/** neve 的语义复核输出。修复与否最终由 blocking issue 决定。 */
export const qaReviewSchema = z.object({
  verdict: z.preprocess(normalizeVerdict, z.enum(["pass", "fix"])),
  issues: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.array(qaIssueSchema).max(20).optional().default([]),
  ),
  summary: z.preprocess(
    (value) => (value === null ? undefined : value),
    z.string().trim().max(1_000).optional(),
  ),
});

export type QaReview = z.infer<typeof qaReviewSchema>;
export type QaReviewIssue = z.infer<typeof qaIssueSchema>;

/** 只要存在 blocking issue，就必须触发修复；直接看问题而不只看 verdict。 */
export function hasBlockingIssues(review: QaReview): boolean {
  return review.issues.some((issue) => issue.severity === "blocking");
}
