import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { NewProjectClient } from "@/components/app/new-project-client";
import {
  getCurrentAuthSession,
  needsPhoneCompletion,
} from "@/lib/insforge/server";
import { listMaskedUserApiKeys } from "@/lib/insforge/vault";

export default async function NewProjectPage() {
  const session = await getCurrentAuthSession();
  if (!session) {
    redirect("/sign-in?next=/new");
  }

  if (needsPhoneCompletion(session.profile)) {
    redirect("/complete-profile");
  }

  const savedKeys = await listMaskedUserApiKeys(session.user.id);
  const fullName =
    session.profile?.full_name || session.user.name || session.user.email;

  return (
    <AppShell userName={fullName} userEmail={session.user.email}>
      <NewProjectClient
        initialFullName={fullName}
        onboardingCompleted={Boolean(session.profile?.onboarding_completed)}
        defaultBuilderProfile={session.profile?.builder_profile ?? "first-time"}
        defaultAgentTargets={
          session.profile?.default_agent_targets ?? ["t3-code", "codex"]
        }
        defaultProvider={session.profile?.preferred_provider ?? "google"}
        initialSavedKeys={savedKeys}
      />
    </AppShell>
  );
}
