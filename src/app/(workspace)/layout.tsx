import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { getConfig } from "@/lib/env";
import { getWorkspaceProjects } from "@/lib/server/projects";
import { getWorkspaceId } from "@/lib/server/workspace";

export const dynamic = "force-dynamic";

/**
 * Keeps the sidebar mounted while navigating between Home and projects. The
 * sidebar data is request-scoped cached and shared with the Home page list.
 */
export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const config = getConfig();
  const workspaceId = await getWorkspaceId();
  const projects = workspaceId ? await getWorkspaceProjects(workspaceId) : [];

  return (
    <AppShell projects={projects} mockMode={config.llm.mode === "mock"}>
      {children}
    </AppShell>
  );
}
