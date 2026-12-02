"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUp,
  Check,
  CheckCircle2,
  GitBranch,
  Lock,
  ShieldCheck,
  Terminal,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

const USER_PROMPT = "/graph Build team checkout & billing";

// Stage 0: typing in composer
// Stage 1: user message sent
// Stage 2: /architect blueprint drafted & waiting for approval
// Stage 3: user approves
// Stage 4: /graph spawns parallel bounded workers (T1, T2, T3)
// Stage 5: independent /review catches real defect on T2 only
// Stage 6: /graph self-heals T2, re-verifies PASS, locks rule in context/lessons.md
type SimStage = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const STAGE_STATUS: Record<
  SimStage,
  { label: string; tone: "neutral" | "amber" | "emerald" }
> = {
  0: { label: "Typing prompt", tone: "neutral" },
  1: { label: "Routing /graph", tone: "neutral" },
  2: { label: "Blueprint ready", tone: "neutral" },
  3: { label: "Approved", tone: "emerald" },
  4: { label: "Building 3 tasks", tone: "neutral" },
  5: { label: "Review caught bug", tone: "amber" },
  6: { label: "Self-healed · Locked", tone: "emerald" },
};

export function HeroSimulation() {
  const [stage, setStage] = useState<SimStage>(0);
  const [typedChars, setTypedChars] = useState(0);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setStage(6);
      setTypedChars(USER_PROMPT.length);
      return;
    }

    const timers: number[] = [];
    setStage(0);
    setTypedChars(0);

    // 1. Type the prompt character by character into the chat input
    const charIntervalMs = 42;
    for (let i = 1; i <= USER_PROMPT.length; i += 1) {
      timers.push(
        window.setTimeout(() => {
          setTypedChars(i);
        }, 280 + i * charIntervalMs),
      );
    }

    const typingDoneAt = 280 + USER_PROMPT.length * charIntervalMs;

    // 2. Unfold the real /graph execution sequence automatically
    timers.push(window.setTimeout(() => setStage(1), typingDoneAt + 320));
    timers.push(window.setTimeout(() => setStage(2), typingDoneAt + 1100));
    timers.push(window.setTimeout(() => setStage(3), typingDoneAt + 2500));
    timers.push(window.setTimeout(() => setStage(4), typingDoneAt + 3350));
    timers.push(window.setTimeout(() => setStage(5), typingDoneAt + 5300));
    timers.push(window.setTimeout(() => setStage(6), typingDoneAt + 7400));

    // 3. Hold completed view, then replay cleanly
    timers.push(
      window.setTimeout(() => {
        setCycle((prev) => prev + 1);
      }, typingDoneAt + 11400),
    );

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [cycle]);

  const status = STAGE_STATUS[stage];
  const isTyping = stage === 0;
  const typedText = USER_PROMPT.slice(0, typedChars);

  return (
    <div
      aria-label="Live simulation of a GraphFlow coding session"
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-black/20"
    >
      {/* Coding Agent Window Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/50 px-3.5 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-muted-foreground sm:text-xs">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate font-medium text-foreground">
            my-app · AI Agent
          </span>
          <span className="hidden text-muted-foreground/50 sm:inline">·</span>
          <span className="hidden items-center gap-1 text-[11px] text-muted-foreground sm:inline-flex">
            <GitBranch className="h-3 w-3" />
            main
          </span>
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors duration-200",
            status.tone === "emerald"
              ? "border-primary/35 bg-accent text-accent-foreground"
              : status.tone === "amber"
                ? "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                : "border-border bg-background text-muted-foreground",
          )}
        >
          {status.tone === "emerald" ? (
            <CheckCircle2 className="h-3 w-3 text-primary" />
          ) : status.tone === "amber" ? (
            <AlertTriangle className="h-3 w-3" />
          ) : (
            <ShieldCheck className="h-3 w-3 text-primary" />
          )}
          {status.label}
        </span>
      </div>

      {/* Live Agent Thread Feed (fixed min-height prevents layout shift) */}
      <div className="flex min-h-[348px] flex-col justify-between bg-background/40 p-3.5 sm:min-h-[364px] sm:p-4">
        <div className="space-y-2.5">
          {/* Empty-state hint during initial typing beat */}
          {stage === 0 && (
            <div className="flex min-h-[248px] flex-col items-center justify-center gap-2 text-center">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-card text-primary">
                <Terminal className="h-4 w-4" />
              </div>
              <p className="text-xs font-medium text-foreground">
                Ready in <code className="font-mono text-primary">my-app/</code>
              </p>
              <p className="max-w-[260px] text-[11px] leading-relaxed text-muted-foreground">
                Type <code className="font-mono text-foreground">/graph</code>{" "}
                with what you want to build—your agent plans, builds, checks,
                and fixes automatically.
              </p>
            </div>
          )}

          {/* 1. User Prompt Bubble */}
          {stage >= 1 && (
            <div className="animate-step-in flex justify-end">
              <div className="max-w-[90%] rounded-xl rounded-tr-sm border border-primary/25 bg-accent px-3 py-2 font-mono text-[11px] text-accent-foreground sm:text-xs">
                <span className="font-semibold text-primary">/graph</span> Build
                team checkout &amp; billing
              </div>
            </div>
          )}

          {/* 2. /architect Blueprint + Approval */}
          {stage >= 2 && (
            <div className="animate-step-in rounded-xl border border-border bg-card px-3 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-foreground">
                  /architect · Plan
                </span>
                {stage >= 3 ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-primary">
                    <Check className="h-3 w-3" />
                    Approved by you
                  </span>
                ) : (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    Paused for your OK
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Drafted{" "}
                <code className="font-mono text-foreground/85">
                  context/blueprints/checkout.md
                </code>{" "}
                with 3 isolated tasks.
              </p>
            </div>
          )}

          {/* 3. Parallel Workers + /review Catch + Self-Heal */}
          {stage >= 4 && (
            <div className="animate-step-in rounded-xl border border-border bg-card p-3 text-xs">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-foreground">
                  {stage === 4
                    ? "/graph · Parallel Workers"
                    : stage === 5
                      ? "/review · Independent Audit"
                      : "/graph · Self-Healed & Verified"}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {stage === 4
                    ? "graphify update ."
                    : stage === 5
                      ? "1 failed unit"
                      : "3/3 PASS"}
                </span>
              </div>

              <div className="space-y-1.5">
                {/* T1 */}
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/70 px-2.5 py-1.5 text-[11px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <Check className="h-3 w-3 shrink-0 text-primary" />
                    <span className="truncate font-medium text-foreground">
                      T1 · Checkout schema
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-primary">
                    PASS
                  </span>
                </div>

                {/* T2 — catches defect at stage 5, repairs cleanly at stage 6 */}
                <div
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors duration-200",
                    stage === 5
                      ? "border-amber-500/45 bg-amber-500/10"
                      : stage === 6
                        ? "border-primary/40 bg-accent/60"
                        : "border-border bg-background/70",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {stage === 5 ? (
                      <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                    ) : stage === 6 ? (
                      <Wrench className="h-3 w-3 shrink-0 text-primary" />
                    ) : (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-primary/70" />
                    )}
                    <span className="truncate font-medium text-foreground">
                      T2 · Billing API route
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-[10px] font-medium",
                      stage === 5
                        ? "text-amber-600 dark:text-amber-400"
                        : stage === 6
                          ? "text-primary"
                          : "text-muted-foreground",
                    )}
                  >
                    {stage === 4
                      ? "Running…"
                      : stage === 5
                        ? "Missing org_id check"
                        : "Fixed + test PASS"}
                  </span>
                </div>

                {/* T3 */}
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/70 px-2.5 py-1.5 text-[11px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <Check className="h-3 w-3 shrink-0 text-primary" />
                    <span className="truncate font-medium text-foreground">
                      T3 · Checkout UI
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-primary">
                    PASS
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 4. Compounding Trust Ratchet Banner */}
          {stage === 6 && (
            <div className="animate-step-in flex items-center gap-2 rounded-lg border border-primary/30 bg-accent/60 px-3 py-2 text-[11px] text-accent-foreground">
              <Lock className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">
                Rule locked in{" "}
                <code className="font-mono font-semibold">
                  context/lessons.md
                </code>{" "}
                + auth test so it never returns.
              </span>
            </div>
          )}
        </div>

        {/* Miniature Chat Composer Bar */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
          <div className="min-w-0 flex-1 font-mono text-[11px] sm:text-xs">
            {isTyping ? (
              <span className="text-foreground">
                {typedText}
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-primary align-baseline"
                />
              </span>
            ) : (
              <span className="text-muted-foreground/65">
                {stage === 6
                  ? "Next: /verify cli to test the live app…"
                  : "Agent executing /graph workflow…"}
              </span>
            )}
          </div>

          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-transform duration-150",
              isTyping && typedChars === USER_PROMPT.length
                ? "scale-95 bg-primary text-primary-foreground"
                : isTyping
                  ? "bg-primary/90 text-primary-foreground"
                  : "bg-secondary text-muted-foreground",
            )}
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}
