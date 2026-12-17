import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { ProjectWorkspace } from "@/components/project/project-workspace";
import { getConfig } from "@/lib/env";
import { listProjects, getProjectState } from "@/lib/server/projects";
import { getWorkspaceId } from "@/lib/server/workspace";
import { isUuid } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const workspaceId = await getWorkspaceId();
  if (!workspaceId) notFound();

  const config = getConfig();
  const [projectState, projects] = await Promise.all([
    getProjectState(id, workspaceId),
    listProjects(workspaceId),
  ]);
  if (!projectState) notFound();

  const mockMode = config.llm.mode === "mock";

  return (
    <AppShell projects={projects} mockMode={mockMode}>
      <ProjectWorkspace
        key={projectState.project.id}
        initialState={projectState}
        maxPromptChars={config.limits.maxPromptChars}
        mockMode={mockMode}
      />
    </AppShell>
  );
}
