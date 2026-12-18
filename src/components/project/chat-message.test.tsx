// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { MessageView } from "@/lib/types";
import { ChatMessage } from "./chat-message";

const message: MessageView = {
  id: "message-version",
  role: "assistant",
  agent: "william",
  kind: "version",
  content: "已完成 Version 1。",
  data: {
    versionId: "version-1",
    versionNumber: 1,
    summary: "一个可用的 2048 游戏。",
    qa: {
      verdict: "pass",
      issues: [
        {
          severity: "nit",
          title: "neve 语义复核未完成",
          detail: "复核结果格式异常，本次仅使用规则与编译检查。",
          source: "review",
        },
      ],
      attempts: 1,
      repaired: false,
      semanticChecked: false,
    },
    repaired: false,
  },
  createdAt: "2026-12-18T00:00:00.000Z",
};

afterEach(cleanup);

describe("ChatMessage version QA details", () => {
  it("keeps non-blocking QA findings available from the version card", () => {
    render(
      <ChatMessage
        message={message}
        currentVersionId="version-1"
        viewingVersionId="version-1"
      />,
    );

    const summary = screen.getByText("查看 neve 的复核发现（1）");
    fireEvent.click(summary);
    expect(screen.getByText("neve 语义复核未完成")).toBeTruthy();
    expect(screen.getByText(/仅使用规则与编译检查/)).toBeTruthy();
  });
});
