import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInClient } from "@/components/auth/sign-in-client";
import { getCurrentAuthSession } from "@/lib/insforge/server";

export default async function SignInPage() {
  const session = await getCurrentAuthSession();
  if (session) {
    redirect("/dashboard");
  }
  return (
    <Suspense>
      <SignInClient />
    </Suspense>
  );
}
