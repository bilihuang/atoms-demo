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
    render(<CodeView files={null} html={html} versionNumber={2} stack="react" />);

    expect(
      screen.getByRole("region", { name: "Version 2 的项目源代码（只读）" }),
    ).toBeTruthy();
    expect(screen.getByRole("region", { name: "源代码内容" }).textContent).toContain(
      "<!DOCTYPE html>",
    );
    fireEvent.click(screen.getByRole("button", { name: "复制当前文件" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(html));
    expect(await screen.findByText("已复制当前文件")).toBeTruthy();
  });

  it("shows a file tree and switches the selected source file", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const files = {
      "src/App.tsx": "export default function App() { return <main>App</main>; }",
      "src/components/Header.tsx": "export default function Header() { return <h1>Header</h1>; }",
      "src/styles.css": "main { color: red; }",
    };
    render(
      <CodeView
        files={files}
        html="<!doctype html><html></html>"
        versionNumber={3}
        stack="react"
      />,
    );

    expect(screen.getByText("React 工程")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "工程文件" })).toBeTruthy();
    expect(screen.getByText("src/App.tsx")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Header.tsx" }));
    expect(screen.getByText("src/components/Header.tsx")).toBeTruthy();
    expect(screen.getByRole("region", { name: "源代码内容" }).textContent).toContain(
      "export default function Header",
    );

    fireEvent.click(screen.getByRole("button", { name: "复制当前文件" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(files["src/components/Header.tsx"]));
  });

  it("shows a Vue file tree and defaults to App.vue", () => {
    const files = {
      "src/App.vue": '<script setup lang="ts"></script><template><main>App</main></template>',
      "src/components/TodoRow.vue": "<template><li>Row</li></template>",
      "src/styles.css": "main { color: red; }",
    };
    render(
      <CodeView
        files={files}
        html="<!doctype html><html></html>"
        versionNumber={4}
        stack="vue"
      />,
    );

    expect(screen.getByText("Vue 工程")).toBeTruthy();
    expect(screen.getByText("src/App.vue")).toBeTruthy();
    expect(screen.getByRole("region", { name: "源代码内容" }).textContent).toContain(
      'script setup lang="ts"',
    );
    fireEvent.click(screen.getByRole("button", { name: "TodoRow.vue" }));
    expect(screen.getByText("src/components/TodoRow.vue")).toBeTruthy();
  });
});
