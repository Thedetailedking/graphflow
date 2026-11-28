import { redirect } from "next/navigation";
import { CompleteProfileClient } from "@/components/auth/complete-profile-client";
import {
  getCurrentAuthSession,
  needsPhoneCompletion,
} from "@/lib/insforge/server";

export default async function CompleteProfilePage() {
  const session = await getCurrentAuthSession();
  if (!session) {
    redirect("/sign-in");
  }

  if (!needsPhoneCompletion(session.profile)) {
    redirect("/dashboard");
  }

  return (
    <CompleteProfileClient
      initialName={session.profile?.full_name ?? session.user.name ?? ""}
    />
  );
}
