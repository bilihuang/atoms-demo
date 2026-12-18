import { HomeHero } from "@/components/home/home-hero";
import { getConfig } from "@/lib/env";
import { getWorkspaceProjects } from "@/lib/server/projects";
import { getWorkspaceId } from "@/lib/server/workspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const config = getConfig();
  const workspaceId = await getWorkspaceId();
  const projects = workspaceId ? await getWorkspaceProjects(workspaceId) : [];
  const mockMode = config.llm.mode === "mock";

  return (
    <HomeHero
      projects={projects}
      maxPromptChars={config.limits.maxPromptChars}
      mockMode={mockMode}
    />
  );
}
