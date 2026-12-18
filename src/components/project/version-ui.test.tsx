// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VersionMeta } from "@/lib/types";
import { CodeView } from "./code-view";
import { VersionHistory } from "./version-history";

const versions: VersionMeta[] = [
  {
    id: "version-1",
    number: 1,
    summary: "第一版",
    parentVersionId: null,
    authorAgent: "william",
    createdAt: "2026-12-18T00:00:00.000Z",
  },
  {
    id: "version-2",
    number: 2,
    summary: "第二版",
    parentVersionId: "version-1",
    authorAgent: "william",
    createdAt: "2026-12-18T00:10:00.000Z",
  },
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function versionRow(number: number): HTMLLIElement {
  const row = screen.getByText(`Version ${number}`).closest("li");
  if (!(row instanceof HTMLLIElement)) throw new Error("version row not found");
  return row;
}

describe("VersionHistory", () => {
  it("opens history, switches preview, and restores an old version", async () => {
    const onViewVersion = vi.fn(async () => ({ ok: true as const }));
    const onRestoreVersion = vi.fn(async () => ({ ok: true as const }));
    render(
      <VersionHistory
        versions={versions}
        currentVersionId="version-2"
        viewingVersionId="version-2"
        onViewVersion={onViewVersion}
        onRestoreVersion={onRestoreVersion}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /查看版本历史/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("当前版本")).toBeTruthy();

    fireEvent.click(within(versionRow(1)).getByRole("button", { name: "查看" }));
    await waitFor(() => expect(onViewVersion).toHaveBeenCalledWith("version-1"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: /查看版本历史/ }));
    fireEvent.click(within(versionRow(1)).getByRole("button", { name: /恢复为当前/ }));
    await waitFor(() => expect(onRestoreVersion).toHaveBeenCalledWith("version-1"));
  });
});

describe("CodeView", () => {
  it("renders a read-only code region and copies the full document", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const html = "<!DOCTYPE html>\n<html><body>demo</body></html>";
    render(<CodeView html={html} versionNumber={2} />);

    expect(
      screen.getByRole("region", { name: "Version 2 的 HTML 源代码（只读）" }),
    ).toBeTruthy();
    expect(screen.getByRole("region", { name: "HTML 代码内容" }).textContent).toContain(
      "<!DOCTYPE html>",
    );
    fireEvent.click(screen.getByRole("button", { name: "复制完整 HTML 代码" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(html));
    expect(await screen.findByText("已复制")).toBeTruthy();
  });
});
