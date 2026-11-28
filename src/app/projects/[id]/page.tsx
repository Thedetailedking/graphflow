import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { ProjectWorkspaceClient } from "@/components/app/project-workspace-client";
import { renderProjectBundle, validateGeneratedBundle } from "@/engine";
import { getUserProjectById } from "@/lib/insforge/projects";
import {
  getCurrentAuthSession,
  needsPhoneCompletion,
} from "@/lib/insforge/server";
import { listMaskedUserApiKeys } from "@/lib/insforge/vault";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getCurrentAuthSession();
  if (!session) {
    redirect(`/sign-in?next=/projects/${id}`);
  }

  if (needsPhoneCompletion(session.profile)) {
    redirect("/complete-profile");
  }

  const [project, savedKeys] = await Promise.all([
    getUserProjectById(session.user.id, id),
    listMaskedUserApiKeys(session.user.id),
  ]);

  if (!project) {
    notFound();
  }

  const bundle = renderProjectBundle(project.blueprint);
  const validation = validateGeneratedBundle(bundle);
  const fullName =
    session.profile?.full_name || session.user.name || session.user.email;

  return (
    <AppShell userName={fullName} userEmail={session.user.email}>
      <ProjectWorkspaceClient
        projectId={project.id}
        stackSummary={project.stackSummary}
        rawSpecText={project.rawSpecText}
        sourceFileName={project.sourceFileName}
        sourceFileSize={project.sourceFileSize}
        hasSourceDocument={Boolean(project.sourceFileKey)}
        updatedAt={project.updatedAt}
        initialBlueprint={project.blueprint}
        initialBundle={bundle}
        initialValidation={validation}
        savedKeys={savedKeys}
        defaultProvider={session.profile?.preferred_provider ?? "google"}
      />
    </AppShell>
  );
}
