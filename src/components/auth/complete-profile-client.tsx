"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Loader2, Phone, Sparkles, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function CompleteProfileClient({
  initialName,
}: {
  initialName: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setErrorMessage("Please enter your full name.");
      return;
    }

    setErrorMessage(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(data.error ?? "Please enter a valid phone number.");
        setIsBusy(false);
        return;
      }

      router.push("/new");
      router.refresh();
    } catch {
      setErrorMessage("Network error. Please try again.");
      setIsBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-architectural-grid">
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />
      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-4 flex justify-end">
          <ThemeToggle />
        </div>

        <Card className="animate-page-enter border-border bg-card shadow-2xl shadow-black/25">
          <CardContent className="space-y-5 p-6 sm:p-7">
            <div className="space-y-1.5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/35 bg-accent text-accent-foreground">
                <Sparkles className="h-4 w-4" />
              </div>
              <h1 className="pt-2 text-2xl font-bold tracking-tight">
                Confirm your details
              </h1>
              <p className="text-sm text-muted-foreground">
                Make sure we have your real name and phone number, then we&apos;ll
                step right into setting up your first project.
              </p>
            </div>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="cp-name"
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <User className="h-3.5 w-3.5 text-primary" />
                  Your Real Full Name
                </label>
                <input
                  id="cp-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your real full name"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
                />
                <p className="text-[11px] text-muted-foreground">
                  Signed in with a Google or GitHub nickname? Replace it above —
                  we&apos;ll always keep the name you save here.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cp-phone"
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <Phone className="h-3.5 w-3.5 text-primary" />
                  Phone Number
                </label>
                <input
                  id="cp-phone"
                  type="tel"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234 801 234 5678"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
                />
              </div>

              {errorMessage && (
                <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {errorMessage}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={isBusy}
                className="h-11 w-full"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Opening Step 01 · Setup…
                  </>
                ) : (
                  <>
                    Continue to Step 01 · Setup
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
