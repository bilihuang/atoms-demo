// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const pathname = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

import { WorkspaceLoading } from "./workspace-loading";

afterEach(cleanup);

describe("WorkspaceLoading", () => {
  it("renders the project skeleton for a project route", () => {
    pathname.current = "/projects/123e4567-e89b-12d3-a456-426614174000";
    render(<WorkspaceLoading />);

    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText(/正在打开项目/)).toBeTruthy();
  });

  it("renders the Home skeleton for the home route", () => {
    pathname.current = "/";
    render(<WorkspaceLoading />);

    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.getByText(/正在打开 Home/)).toBeTruthy();
  });
});
