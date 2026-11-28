"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Sparkles,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function SignUpClient() {
  const router = useRouter();
  const [step, setStep] = useState<"form" | "verify">("form");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [isBusy, setIsBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/auth/sign-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        }),
      });

      const data = (await response.json()) as {
        authenticated?: boolean;
        needsVerification?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(data.error ?? "Could not create your account.");
        setIsBusy(false);
        return;
      }

      if (data.needsVerification) {
        setStep("verify");
        setIsBusy(false);
        setStatusMessage(
          `We sent a 6-digit verification code to ${email.trim()}.`,
        );
        return;
      }

      router.push("/new");
      router.refresh();
    } catch {
      setErrorMessage("Network error. Please try again.");
      setIsBusy(false);
    }
  }

  async function handleVerifyCode(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setIsBusy(true);

    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          fullName: fullName.trim(),
          phone: phone.trim(),
        }),
      });

      const data = (await response.json()) as {
        authenticated?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(data.error ?? "Invalid verification code.");
        setIsBusy(false);
        return;
      }

      router.push("/new");
      router.refresh();
    } catch {
      setErrorMessage("Network error while verifying code.");
      setIsBusy(false);
    }
  }

  async function handleResendCode() {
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
        setErrorMessage(data.error ?? "Could not resend code.");
        return;
      }
      setStatusMessage("A fresh verification code has been sent.");
    } catch {
      setErrorMessage("Could not resend code right now.");
    } finally {
      setResending(false);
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
                <Sparkles className="h-4 w-4" />
              </div>
              <h1 className="pt-2 text-2xl font-bold tracking-tight">
                {step === "form"
                  ? "Create your free account"
                  : "Verify your email"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {step === "form"
                  ? "Save your projects, past specs, and optional encrypted AI keys."
                  : `Enter the 6-digit code sent to ${email.trim()}.`}
              </p>
            </div>

            {step === "form" ? (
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
                  onSubmit={(e) => void handleSignUp(e)}
                  className="space-y-3.5"
                >
                  <div className="space-y-1">
                    <label
                      htmlFor="su-name"
                      className="flex items-center gap-1.5 text-xs font-medium"
                    >
                      <User className="h-3.5 w-3.5 text-primary" />
                      Full Name
                    </label>
                    <input
                      id="su-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Chidi Okonkwo"
                      className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="su-email"
                      className="flex items-center gap-1.5 text-xs font-medium"
                    >
                      <Mail className="h-3.5 w-3.5 text-primary" />
                      Email
                    </label>
                    <input
                      id="su-email"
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
                      htmlFor="su-phone"
                      className="flex items-center gap-1.5 text-xs font-medium"
                    >
                      <Phone className="h-3.5 w-3.5 text-primary" />
                      Phone Number
                    </label>
                    <input
                      id="su-phone"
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

                  <div className="space-y-1">
                    <label
                      htmlFor="su-password"
                      className="flex items-center gap-1.5 text-xs font-medium"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-primary" />
                      Password
                    </label>
                    <input
                      id="su-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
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
                        Creating Account…
                      </>
                    ) : (
                      <>
                        Create Free Account
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>

                <p className="text-center text-xs text-muted-foreground">
                  Already have an account?{" "}
                  <Link
                    href="/sign-in"
                    className="font-medium text-primary hover:underline"
                  >
                    Sign in
                  </Link>
                </p>
              </>
            ) : (
              <form
                onSubmit={(e) => void handleVerifyCode(e)}
                className="space-y-4"
              >
                {statusMessage && (
                  <p className="rounded-lg border border-primary/25 bg-accent/60 px-3 py-2 text-xs text-accent-foreground">
                    {statusMessage}
                  </p>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="su-otp"
                    className="block text-xs font-medium text-foreground"
                  >
                    6-Digit Verification Code
                  </label>
                  <input
                    id="su-otp"
                    type="text"
                    required
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    className="h-12 w-full rounded-lg border border-input bg-background px-4 text-center font-mono text-lg tracking-[0.3em] text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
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
                      Verifying…
                    </>
                  ) : (
                    <>
                      Verify &amp; Continue
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setStep("form")}
                    className="cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    Change email
                  </button>
                  <button
                    type="button"
                    disabled={resending}
                    onClick={() => void handleResendCode()}
                    className="cursor-pointer font-medium text-primary hover:underline disabled:opacity-50"
                  >
                    {resending ? "Sending…" : "Resend code"}
                  </button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
