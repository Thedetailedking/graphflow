import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { getCurrentAuthSession } from "@/lib/insforge/server";
import { listMaskedUserApiKeys } from "@/lib/insforge/vault";

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCurrentAuthSession();
  if (!session) {
    redirect("/sign-in");
  }

  const savedKeys = await listMaskedUserApiKeys(session.user.id);
  const fullName =
    session.profile?.full_name || session.user.name || session.user.email;

  return (
    <AppShell
      userName={fullName}
      userEmail={session.user.email}
      savedKeysCount={savedKeys.length}
    >
      {children}
    </AppShell>
  );
}
