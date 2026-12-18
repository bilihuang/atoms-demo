// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { QaOutcome, RunSummary } from "@/lib/types";
import { ActivityCard } from "./activity-card";
import { RunErrorCard } from "./run-error-card";

const failureQa: QaOutcome = {
  verdict: "fix",
  issues: [
    {
      severity: "blocking",
      title: "棋盘方块高度可能不一致",
      detail: "棋盘缺少等高行轨道，数字内容会让方块高度不同。",
      requirement: "方块大小一致",
      source: "rules",
    },
    {
      severity: "nit",
      title: "最高分加载存在竞态",
      detail: "建议只保留更大的最高分。",
      source: "review",
    },
  ],
  attempts: 2,
  repaired: true,
  semanticChecked: true,
};

const failedRun: RunSummary = {
  id: "run-1",
  status: "failed",
  error: "william 自动修复 1 次后，未通过 neve 验收：棋盘方块高度可能不一致。已保留上一版本。",
  qa: failureQa,
  userMessageId: "message-1",
  createdAt: "2026-12-18T00:00:00.000Z",
  finishedAt: "2026-12-18T00:01:00.000Z",
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("QA failure visibility", () => {
  it("shows neve's blocking and nit findings in the persisted failure card", async () => {
    const onRetry = vi.fn(async () => ({ ok: true as const }));
    render(<RunErrorCard run={failedRun} onRetry={onRetry} />);

    expect(screen.getByText("neve 发现的问题")).toBeTruthy();
    expect(screen.getByText("棋盘方块高度可能不一致")).toBeTruthy();
    expect(screen.getByText(/缺少等高行轨道/)).toBeTruthy();
    expect(screen.getByText("最高分加载存在竞态")).toBeTruthy();
    expect(screen.getByText(/william 已自动修复 1 轮/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /重新尝试/ }));
    await waitFor(() => expect(onRetry).toHaveBeenCalledTimes(1));
  });

  it("shows finding details while the live activity card is still repairing", () => {
    render(
      <ActivityCard
        activity={{
          steps: [
            {
              stepId: "review-1",
              agent: "neve",
              label: "验收应用",
              status: "done",
              attempt: 1,
            },
          ],
          progress: null,
          qa: { attempt: 1, outcome: failureQa },
        }}
      />,
    );

    expect(screen.getByText("neve 发现 1 个阻塞问题，交给 william 修复。")).toBeTruthy();
    expect(screen.getByText("棋盘方块高度可能不一致")).toBeTruthy();
    expect(screen.getByText(/数字内容会让方块高度不同/)).toBeTruthy();
  });
});
