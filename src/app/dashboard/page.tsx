import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { DashboardClient } from "@/components/app/dashboard-client";
import { listUserProjects } from "@/lib/insforge/projects";
import {
  getCurrentAuthSession,
  needsPhoneCompletion,
} from "@/lib/insforge/server";
import { listMaskedUserApiKeys } from "@/lib/insforge/vault";

export default async function DashboardPage() {
  const session = await getCurrentAuthSession();
  if (!session) {
    redirect("/sign-in?next=/dashboard");
  }

  if (needsPhoneCompletion(session.profile)) {
    redirect("/complete-profile");
  }

  const [projects, savedKeys] = await Promise.all([
    listUserProjects(session.user.id),
    listMaskedUserApiKeys(session.user.id),
  ]);

  const fullName =
    session.profile?.full_name || session.user.name || session.user.email;
  const firstName =
    fullName.trim().split(/\s+/)[0] ||
    session.user.email.split("@")[0] ||
    "Builder";

  return (
    <AppShell userName={fullName} userEmail={session.user.email}>
      <DashboardClient
        firstName={firstName}
        initialProjects={projects}
        savedKeys={savedKeys}
      />
    </AppShell>
  );
}
