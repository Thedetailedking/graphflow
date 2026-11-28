import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { SettingsClient } from "@/components/app/settings-client";
import { getCurrentAuthSession } from "@/lib/insforge/server";
import { listMaskedUserApiKeys } from "@/lib/insforge/vault";

export default async function SettingsPage() {
  const session = await getCurrentAuthSession();
  if (!session) {
    redirect("/sign-in?next=/settings");
  }

  const savedKeys = await listMaskedUserApiKeys(session.user.id);
  const fullName =
    session.profile?.full_name || session.user.name || session.user.email;

  return (
    <AppShell userName={fullName} userEmail={session.user.email}>
      <SettingsClient
        initialProfile={{
          fullName,
          email: session.user.email,
          phone: session.profile?.phone ?? "",
          builderProfile: session.profile?.builder_profile ?? "first-time",
          defaultAgentTargets: session.profile?.default_agent_targets ?? [
            "t3-code",
            "codex",
          ],
          preferredProvider: session.profile?.preferred_provider ?? "google",
        }}
        initialSavedKeys={savedKeys}
      />
    </AppShell>
  );
}
