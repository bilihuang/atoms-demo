import { describe, expect, it } from "vitest";
import type { QaOutcome } from "@/lib/types";
import { QaFailureError } from "@/lib/agents/orchestrator";
import { formatQaFailureMessage } from "./run-executor";

const qa: QaOutcome = {
  verdict: "fix",
  issues: [
    {
      severity: "blocking",
      title: "缺少 html 结束标签",
      detail: "输出可能被截断，缺少 </html>。",
      source: "rules",
    },
  ],
  attempts: 2,
  repaired: true,
  semanticChecked: false,
};

describe("formatQaFailureMessage", () => {
  it("explains the automatic repair, truncation and preserved previous version", () => {
    const error = new QaFailureError("neve 在修复后仍未通过验收", qa, true);
    expect(formatQaFailureMessage(error, true)).toBe(
      "william 自动修复 1 次后，未通过 neve 验收：缺少 html 结束标签（模型输出被 token 上限截断）。已保留上一版本。",
    );
  });

  it("does not claim a previous version exists on a failed first build", () => {
    const error = new QaFailureError(
      "neve 在修复后仍未通过验收",
      { ...qa, repaired: false, attempts: 1 },
      false,
    );
    expect(formatQaFailureMessage(error, false)).toBe(
      "未通过 neve 验收：缺少 html 结束标签。尚未生成可交付版本。",
    );
  });
});
