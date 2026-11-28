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
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ui/theme-toggle";

type SignInMode = "signin" | "verify" | "forgot" | "reset";

function sanitizeNextPath(raw: string | null): string {
  if (!raw) return "/dashboard";
  if (raw.startsWith("/") && !raw.startsWith("//")) {
    return raw;
  }
  return "/dashboard";
}

export function SignInClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const safeNext = sanitizeNextPath(searchParams.get("next"));
  const urlError = searchParams.get("error");

  const [mode, setMode] = useState<SignInMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [isBusy, setIsBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    urlError ? "Sign-in did not complete. Please try again." : null,
  );

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = (await response.json()) as {
        authenticated?: boolean;
        onboardingCompleted?: boolean;
        needsVerification?: boolean;
        error?: string;
      };

      if (!response.ok) {
        if (data.needsVerification) {
          setMode("verify");
          setCode("");
          setIsBusy(false);
          setStatusMessage(
            `Your email (${email.trim()}) isn't verified yet. Enter your 6-digit code or resend a new one below.`,
          );
          return;
        }
        setErrorMessage(data.error ?? "Invalid email or password.");
        setIsBusy(false);
        return;
      }

      const target =
        searchParams.get("next")
          ? safeNext
          : data.onboardingCompleted
            ? "/dashboard"
            : "/new";
      router.push(target);
      router.refresh();
    } catch {
      setErrorMessage("Network error. Please try again.");
      setIsBusy(false);
    }
  }

  async function handleVerifyEmail(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          otp: code.trim(),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(data.error ?? "Invalid or expired verification code.");
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setErrorMessage("Network error while verifying email.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleResendVerification() {
    setErrorMessage(null);
    setStatusMessage(null);
    setResending(true);

    try {
      const response = await fetch("/api/auth/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(data.error ?? "Could not resend verification code.");
        return;
      }
      setStatusMessage(`Sent a fresh 6-digit code to ${email.trim()}.`);
    } catch {
      setErrorMessage("Network error while resending code.");
    } finally {
      setResending(false);
    }
  }

  async function handleSendResetCode(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await response.json()) as {
        message?: string;
        error?: string;
      };
      if (!response.ok) {
        setErrorMessage(data.error ?? "Could not send reset code.");
        return;
      }

      setMode("reset");
      setCode("");
      setNewPassword("");
      setStatusMessage(
        data.message ??
          `We sent a password reset code to ${email.trim()}. Enter it below with your new password.`,
      );
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setIsBusy(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
          newPassword,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(data.error ?? "Could not reset your password.");
        return;
      }

      setMode("signin");
      setPassword("");
      setCode("");
      setNewPassword("");
      setStatusMessage("Password updated! Sign in with your new password.");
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
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to GraphFlow
          </Link>
          <ThemeToggle />
        </div>

        <Card className="border-border bg-card shadow-2xl shadow-black/25">
          <CardContent className="space-y-6 p-6 sm:p-7">
            <div className="space-y-1.5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/35 bg-accent text-accent-foreground">
                {mode === "verify" ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
              </div>
              <h1 className="pt-2 text-2xl font-bold tracking-tight">
                {mode === "signin" && "Welcome back"}
                {mode === "verify" && "Verify your email"}
                {mode === "forgot" && "Reset your password"}
                {mode === "reset" && "Choose a new password"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {mode === "signin" &&
                  "Sign in to access your saved projects, specs, and keys."}
                {mode === "verify" &&
                  "Enter the 6-digit verification code sent to your inbox."}
                {mode === "forgot" &&
                  "Enter your account email and we'll send you a reset code."}
                {mode === "reset" &&
                  "Enter the reset code from your email and your new password."}
              </p>
            </div>

            {mode === "signin" && (
              <>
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
                  onSubmit={(e) => void handleSignIn(e)}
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
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="si-password"
                        className="flex items-center gap-1.5 text-xs font-medium"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-primary" />
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          setErrorMessage(null);
                          setStatusMessage(null);
                        }}
                        className="cursor-pointer text-xs text-primary hover:underline"
                      >
                        Forgot password?
                      </button>
                    </div>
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

                  {statusMessage && (
                    <p className="rounded-lg border border-primary/30 bg-accent/60 px-3 py-2 text-xs text-accent-foreground">
                      {statusMessage}
                    </p>
                  )}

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
              </>
            )}

            {mode === "verify" && (
              <form
                onSubmit={(e) => void handleVerifyEmail(e)}
                className="space-y-4"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="si-otp"
                    className="text-xs font-medium text-foreground"
                  >
                    6-Digit Verification Code
                  </label>
                  <input
                    id="si-otp"
                    type="text"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="123456"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-center font-mono text-lg tracking-[0.25em] text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                {statusMessage && (
                  <p className="rounded-lg border border-primary/30 bg-accent/60 px-3 py-2 text-xs text-accent-foreground">
                    {statusMessage}
                  </p>
                )}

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
                      Verifying…
                    </>
                  ) : (
                    <>
                      Verify &amp; Sign In
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    disabled={resending}
                    onClick={() => void handleResendVerification()}
                    className="cursor-pointer font-medium text-primary hover:underline disabled:opacity-50"
                  >
                    {resending ? "Resending…" : "Resend code"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMessage(null);
                      setStatusMessage(null);
                    }}
                    className="cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    Back to sign in
                  </button>
                </div>
              </form>
            )}

            {mode === "forgot" && (
              <form
                onSubmit={(e) => void handleSendResetCode(e)}
                className="space-y-4"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="fp-email"
                    className="flex items-center gap-1.5 text-xs font-medium"
                  >
                    <Mail className="h-3.5 w-3.5 text-primary" />
                    Account Email
                  </label>
                  <input
                    id="fp-email"
                    type="email"
                    required
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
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
                      Sending Code…
                    </>
                  ) : (
                    <>
                      Send Reset Code
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setErrorMessage(null);
                    setStatusMessage(null);
                  }}
                  className="block w-full cursor-pointer text-center text-xs text-muted-foreground hover:text-foreground"
                >
                  Back to sign in
                </button>
              </form>
            )}

            {mode === "reset" && (
              <form
                onSubmit={(e) => void handleResetPassword(e)}
                className="space-y-4"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="rp-code"
                    className="text-xs font-medium text-foreground"
                  >
                    Reset Code
                  </label>
                  <input
                    id="rp-code"
                    type="text"
                    required
                    inputMode="numeric"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="123456"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-center font-mono text-lg tracking-[0.25em] text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rp-password"
                    className="flex items-center gap-1.5 text-xs font-medium"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-primary" />
                    New Password
                  </label>
                  <input
                    id="rp-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
                  />
                </div>

                {statusMessage && (
                  <p className="rounded-lg border border-primary/30 bg-accent/60 px-3 py-2 text-xs text-accent-foreground">
                    {statusMessage}
                  </p>
                )}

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
                      Updating Password…
                    </>
                  ) : (
                    <>
                      Update Password
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setErrorMessage(null);
                    setStatusMessage(null);
                  }}
                  className="block w-full cursor-pointer text-center text-xs text-muted-foreground hover:text-foreground"
                >
                  Back to sign in
                </button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
