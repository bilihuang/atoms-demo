// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProjectListItem } from "@/lib/types";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/lib/client-api", () => ({ postJson: vi.fn() }));

import { postJson } from "@/lib/client-api";
import { HomeHero } from "./home-hero";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("HomeHero stack selector", () => {
  it("defaults to React and offers Vue", () => {
    render(<HomeHero projects={[]} maxPromptChars={2000} mockMode={false} />);

    const react = screen.getByRole("radio", { name: "React" });
    const vue = screen.getByRole("radio", { name: "Vue" });
    expect(react).toBeInstanceOf(HTMLInputElement);
    expect(vue).toBeInstanceOf(HTMLInputElement);
    expect((react as HTMLInputElement).checked).toBe(true);
    expect((vue as HTMLInputElement).checked).toBe(false);
    expect(screen.getByRole("group", { name: "前端技术栈" })).toBeTruthy();
  });

  it("submits the selected Vue stack with the project prompt", async () => {
    vi.mocked(postJson).mockResolvedValue({
      ok: true,
      data: { projectId: "project-1", runId: "run-1" },
    });
    render(<HomeHero projects={[]} maxPromptChars={2000} mockMode={false} />);

    fireEvent.click(screen.getByRole("radio", { name: "Vue" }));
    fireEvent.change(screen.getByLabelText("描述你想构建的应用"), {
      target: { value: "做一个 Vue 待办应用" },
    });
    const form = screen.getByRole("textbox", { name: "描述你想构建的应用" }).closest("form");
    if (!form) throw new Error("project form not found");
    fireEvent.submit(form);

    await waitFor(() => {
      expect(postJson).toHaveBeenCalledWith("/api/projects", {
        prompt: "做一个 Vue 待办应用",
        stack: "vue",
      });
    });
    expect(router.push).toHaveBeenCalledWith("/projects/project-1");
  });

  it("shows the project stack in the recent-project list", () => {
    const projects: ProjectListItem[] = [
      {
        id: "project-1",
        name: "一个 Vue 待办",
        summary: "本地待办应用",
        stack: "vue",
        currentVersionNumber: 2,
        createdAt: "2026-12-21T00:00:00.000Z",
        updatedAt: "2026-12-21T00:00:00.000Z",
      },
    ];
    render(<HomeHero projects={projects} maxPromptChars={2000} mockMode={false} />);

    const link = screen.getByRole("link", { name: /一个 Vue 待办/ });
    expect(link.textContent).toContain("Vue");
    expect(link.textContent).toContain("v2");
  });
});
