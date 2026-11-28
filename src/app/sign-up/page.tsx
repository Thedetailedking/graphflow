import { redirect } from "next/navigation";
import { SignUpClient } from "@/components/auth/sign-up-client";
import { getCurrentAuthSession } from "@/lib/insforge/server";

export default async function SignUpPage() {
  const session = await getCurrentAuthSession();
  if (session) {
    redirect("/dashboard");
  }
  return <SignUpClient />;
}
