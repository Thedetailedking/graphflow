"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  KeyRound,
  Loader2,
  Mail,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function SignInClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const urlError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    urlError ? "Sign-in did not complete. Please try again." : null,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = (await response.json()) as {
        authenticated?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(data.error ?? "Invalid email or password.");
        return;
      }

      const safeNext = nextPath.startsWith("/") ? nextPath : "/dashboard";
      router.push(safeNext);
      router.refresh();
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col bg-architectural-grid">
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />
      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to GraphFlow
        </Link>

        <Card className="border-border bg-card shadow-2xl shadow-black/25">
          <CardContent className="space-y-6 p-6 sm:p-7">
            <div className="space-y-1.5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/35 bg-accent text-accent-foreground">
                <Sparkles className="h-4 w-4" />
              </div>
              <h1 className="pt-2 text-2xl font-bold tracking-tight">
                Welcome back
              </h1>
              <p className="text-sm text-muted-foreground">
                Sign in to access your saved projects, specs, and keys.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                asChild
                variant="outline"
                className="h-11 w-full text-xs"
              >
                <a href="/api/auth/oauth/start?provider=google">Google</a>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-11 w-full text-xs"
              >
                <a href="/api/auth/oauth/start?provider=github">GitHub</a>
              </Button>
            </div>

            <div className="relative flex items-center justify-center">
              <div className="h-px w-full bg-border" />
              <span className="bg-card px-2.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                or email
              </span>
              <div className="h-px w-full bg-border" />
            </div>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="space-y-3.5"
            >
              <div className="space-y-1">
                <label
                  htmlFor="si-email"
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <Mail className="h-3.5 w-3.5 text-primary" />
                  Email
                </label>
                <input
                  id="si-email"
                  type="email"
                  required
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="si-password"
                  className="flex items-center gap-1.5 text-xs font-medium"
                >
                  <KeyRound className="h-3.5 w-3.5 text-primary" />
                  Password
                </label>
                <input
                  id="si-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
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
                    Signing In…
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            <p className="text-center text-xs text-muted-foreground">
              New to GraphFlow?{" "}
              <Link
                href="/sign-up"
                className="font-medium text-primary hover:underline"
              >
                Create a free account
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
