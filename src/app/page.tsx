import { AppShell } from "@/components/app-shell";
import { HomeHero } from "@/components/home/home-hero";
import { getConfig } from "@/lib/env";
import { listProjects } from "@/lib/server/projects";
import { ensureWorkspace, getWorkspaceId } from "@/lib/server/workspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const config = getConfig();
  const workspaceId = await getWorkspaceId();
  if (workspaceId) await ensureWorkspace(workspaceId);
  const projects = workspaceId ? await listProjects(workspaceId) : [];
  const mockMode = config.llm.mode === "mock";

  return (
    <AppShell projects={projects} mockMode={mockMode}>
      <HomeHero
        projects={projects}
        maxPromptChars={config.limits.maxPromptChars}
        mockMode={mockMode}
      />
    </AppShell>
  );
}
