import { redirect } from "next/navigation";
import { CompleteProfileClient } from "@/components/auth/complete-profile-client";
import { getCurrentAuthSession } from "@/lib/insforge/server";

export default async function CompleteProfilePage() {
  const session = await getCurrentAuthSession();
  if (!session) {
    redirect("/sign-in");
  }

  const hasPhone =
    Boolean(session.profile?.phone) &&
    session.profile?.phone !== "pending" &&
    (session.profile?.phone?.length ?? 0) >= 7;

  if (hasPhone) {
    redirect("/dashboard");
  }

  return (
    <CompleteProfileClient
      initialName={session.profile?.full_name ?? session.user.name ?? ""}
    />
  );
}
