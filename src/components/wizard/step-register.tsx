"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { RegisteredLeadProfile } from "./types";

interface StepRegisterProps {
  onRegistered: (lead: RegisteredLeadProfile) => void;
  onBack: () => void;
}

export function StepRegister({ onRegistered, onBack }: StepRegisterProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          source: "web-register",
        }),
      });

      const data = (await response.json()) as {
        saved?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(
          data.error ?? "Please check your name, email, and phone number.",
        );
        return;
      }

      onRegistered({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        registeredAt: Date.now(),
      });
    } catch {
      setErrorMessage(
        "Connection error while saving your details. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="animate-step-in mx-auto max-w-lg px-4 py-10 sm:px-6 sm:py-16">
      <Card className="border-border bg-card shadow-xl shadow-black/20">
        <CardContent className="space-y-6 p-5 sm:p-8">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-widest text-primary">
              Free Instant Access
            </p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Enter your details to start
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Unlock the workflow generator for free and get practical updates
              when we ship new AI workflow templates.
            </p>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="lead-name"
                className="flex items-center gap-1.5 text-xs font-medium text-foreground"
              >
                <User className="h-3.5 w-3.5 text-primary" />
                Full Name
              </label>
              <input
                id="lead-name"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Chidi Okonkwo"
                className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="lead-email"
                className="flex items-center gap-1.5 text-xs font-medium text-foreground"
              >
                <Mail className="h-3.5 w-3.5 text-primary" />
                Email Address
              </label>
              <input
                id="lead-email"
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

            <div className="space-y-1.5">
              <label
                htmlFor="lead-phone"
                className="flex items-center gap-1.5 text-xs font-medium text-foreground"
              >
                <Phone className="h-3.5 w-3.5 text-primary" />
                Phone Number
              </label>
              <input
                id="lead-phone"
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
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                onClick={onBack}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="h-11 w-full sm:w-auto"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Unlocking…
                  </>
                ) : (
                  <>
                    Continue to Generator
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </form>

          <p className="flex items-center gap-1.5 border-t border-border pt-4 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              One-time registration on this browser. Your AI API keys remain
              100% private in your browser session.
            </span>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
